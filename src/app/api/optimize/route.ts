import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { logPlatformEvent } from "@/lib/supabase/telemetry";
import { enforceAiAccessAndQuota } from "@/lib/ai/guard";

const OPT_RATE_WINDOW_MS = 60 * 1000;
const OPT_MAX_PER_WINDOW = 10;

declare global {
  var __monodotOptRate:
    | Map<string, { count: number; resetAt: number }>
    | undefined;
}

function checkRateLimit(req: NextRequest): boolean {
  if (!globalThis.__monodotOptRate) {
    globalThis.__monodotOptRate = new Map();
  }
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local";
  const now = Date.now();
  const rec = globalThis.__monodotOptRate.get(ip);
  if (!rec || rec.resetAt <= now) {
    globalThis.__monodotOptRate.set(ip, {
      count: 1,
      resetAt: now + OPT_RATE_WINDOW_MS,
    });
    return true;
  }
  if (rec.count >= OPT_MAX_PER_WINDOW) return false;
  rec.count++;
  return true;
}

interface OptimizeResult {
  currentComplexity: string;
  optimizedComplexity: string;
  verdict: "Already optimal" | "Can be cleaner" | "Major speedup possible";
  summary: string;
  improvements: string[];
  optimizedCode: string;
}

function tryParseJson(raw: string): Partial<OptimizeResult> | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return JSON.parse(cleaned) as Partial<OptimizeResult>;
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1)) as Partial<OptimizeResult>;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(req: NextRequest) {
  const startedAt = Date.now();
  try {
    if (!checkRateLimit(req)) {
      return NextResponse.json(
        { error: "Too many optimization requests. Please wait a few seconds." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const code = String(body?.code || "").trim().slice(0, 8000);
    const problemId = String(body?.problemId || "").trim().slice(0, 24);
    const problemName = String(body?.problemName || "Codeforces Problem")
      .trim()
      .slice(0, 120);
    const language = String(body?.language || "C++20").trim().slice(0, 40);
    const rating = Number(body?.rating || 0);
    const tags: string[] = Array.isArray(body?.tags) ? body.tags.slice(0, 5) : [];
    const runtimeMs = Number(body?.runtimeMs || 0);
    const memoryKb = Number(body?.memoryKb || 0);
    const handle = String(body?.handle || "anonymous").trim().slice(0, 64);
    const userRating = Number(body?.userRating || 1200);
    const timezone = String(body?.timezone || "Asia/Kolkata").trim();

    if (!code || code.length < 10) {
      return NextResponse.json(
        { error: "Paste or write your solution code first (at least 10 characters)." },
        { status: 400 }
      );
    }

    // Server-side enforcement: maintenanceMode, suspension, per-user AI disable, and daily quota
    const guard = await enforceAiAccessAndQuota(req, handle, timezone);
    if (!guard.allowed) {
      return NextResponse.json(
        { error: guard.error || "Access restricted." },
        { status: guard.status || 403 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return NextResponse.json(
        { error: "Gemini API key is not configured on the server." },
        { status: 503 }
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const preferredModel = guard.adminConfig.aiModel || "gemini-3.5-flash-lite";
    const candidateModels = Array.from(
      new Set([
        preferredModel,
        "gemini-3.5-flash-lite",
        "gemini-3.5-flash",
        "gemini-2.5-flash-lite",
        "gemini-2.5-flash",
      ])
    );

    const prompt = `You are a Grandmaster Codeforces code reviewer inside Monodot.
Review the user's solution for Codeforces ${problemId} (${problemName}${rating ? `, rating ${rating}` : ""}${tags.length ? `, tags: ${tags.join(", ")}` : ""}).
User context: CF handle=${handle}, rating=${userRating}, language=${language}${runtimeMs ? `, AC runtime=${runtimeMs}ms, memory=${memoryKb}KB` : ""}.

Return ONLY valid JSON matching this exact schema:
{
  "currentComplexity": "Time: O(...), Space: O(...)",
  "optimizedComplexity": "Time: O(...), Space: O(...)",
  "verdict": "Already optimal" | "Can be cleaner" | "Major speedup possible",
  "summary": "2 crisp, encouraging sentences explaining the main algorithmic or implementation upgrade.",
  "improvements": [
    "3 to 4 concrete, specific bullet points (e.g. fast I/O, avoiding O(N^2) nested loops, cleaner STL/Python idioms, 64-bit overflow safety)"
  ],
  "optimizedCode": "Complete, clean, contest-ready optimized code in ${language} with brief helpful comments only where non-obvious."
}

User's Code:
${code}`;

    let text = "";
    let usedEngine = "gemini-3.5-flash-lite";
    let lastErr: unknown = null;

    for (const modelName of candidateModels) {
      for (let attempt = 0; attempt < 2; attempt++) {
        try {
          const model = genAI.getGenerativeModel({
            model: modelName,
            generationConfig: {
              temperature: 0.35,
              maxOutputTokens: 4096,
              responseMimeType: "application/json",
            },
          });
          const result = await model.generateContent(prompt);
          const out = result.response.text()?.trim() || "";
          if (out) {
            text = out;
            usedEngine = modelName;
            lastErr = null;
            break;
          }
        } catch (err) {
          lastErr = err;
          if (attempt === 0) {
            await new Promise((r) => setTimeout(r, 600));
          }
        }
      }
      if (text) break;
    }

    if (!text) {
      const msg = lastErr instanceof Error ? lastErr.message : "";
      const isSpike = msg.includes("503") || msg.includes("429");
      return NextResponse.json(
        {
          error: isSpike
            ? "Gemini AI is experiencing a brief traffic spike. Please click Optimize It again in a few seconds."
            : "Could not reach Gemini AI right now. Please try again.",
        },
        { status: isSpike ? 503 : 502 }
      );
    }

    const parsed = tryParseJson(text);

    if (!parsed?.summary || !parsed?.optimizedCode) {
      return NextResponse.json(
        { error: "Could not parse AI code review. Please try again." },
        { status: 502 }
      );
    }

    const responsePayload = {
      engine: usedEngine,
      currentComplexity: parsed.currentComplexity || "Analyzed",
      optimizedComplexity: parsed.optimizedComplexity || "Optimized",
      verdict:
        parsed.verdict === "Already optimal" ||
        parsed.verdict === "Can be cleaner" ||
        parsed.verdict === "Major speedup possible"
          ? parsed.verdict
          : "Can be cleaner",
      summary: parsed.summary.trim(),
      improvements: Array.isArray(parsed.improvements)
        ? parsed.improvements.slice(0, 5).map(String)
        : [],
      optimizedCode: parsed.optimizedCode.trim(),
    };

    void logPlatformEvent({
      actor: handle,
      category: "ai_prompt",
      action: "optimize_code",
      detail: {
        problemId,
        language,
        verdict: responsePayload.verdict,
        engine: usedEngine,
        topic: "code_optimize",
        latencyMs: Date.now() - startedAt,
      },
    });

    return NextResponse.json(responsePayload);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to optimize code.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
