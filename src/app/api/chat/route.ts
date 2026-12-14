import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { findRecommendedCFProblems } from "@/lib/cf/engine";
import { getStoredStatement } from "@/lib/cf/statements";
import { enforceAiAccessAndQuota } from "@/lib/ai/guard";
import {
  classifyPromptTopic,
  recordPromptTrend,
} from "@/lib/prompts/trending";
import { logPlatformEvent } from "@/lib/supabase/telemetry";
import {
  CFAnalyticsData,
  CFProfile,
  ChatCodeBlock,
  ContestProblemSlot,
  RecommendedProblem,
  StudyResource,
  UserSettings,
} from "@/types/monodot";

const OFF_TOPIC_PATTERNS = [
  /\b(recipe|cooking|pizza|movie|netflix|dating|girlfriend|boyfriend|weather|stock market|crypto|bitcoin|astrology|horoscope|lyrics|write a poem)\b/i,
];

// Per-IP burst protection (15 req/min; upgraded to Upstash Redis in Step 4 for multi-instance scale)
const CHAT_RATE_WINDOW_MS = 60 * 1000;
const CHAT_MAX_PER_WINDOW = 15;
declare global {
  var __monodotChatRate:
    | Map<string, { count: number; resetAt: number }>
    | undefined;
}
function checkChatRateLimit(req: NextRequest): boolean {
  if (!globalThis.__monodotChatRate) {
    globalThis.__monodotChatRate = new Map();
  }
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local";
  const now = Date.now();
  const rec = globalThis.__monodotChatRate.get(ip);
  if (!rec || rec.resetAt <= now) {
    globalThis.__monodotChatRate.set(ip, {
      count: 1,
      resetAt: now + CHAT_RATE_WINDOW_MS,
    });
    return true;
  }
  if (rec.count >= CHAT_MAX_PER_WINDOW) return false;
  rec.count++;
  return true;
}

function buildSafeDynamicUrl(
  source: StudyResource["source"],
  searchQuery: string
): string {
  const q = searchQuery.trim() || "codeforces competitive programming tutorial";
  switch (source) {
    case "YouTube":
      return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
    case "USACO Guide":
      return `https://www.google.com/search?q=${encodeURIComponent(`site:usaco.guide ${q}`)}`;
    case "CP-Algorithms":
      return `https://www.google.com/search?q=${encodeURIComponent(`site:cp-algorithms.com ${q}`)}`;
    case "CF Edu":
      return `https://codeforces.com/edu/courses`;
    case "Codeforces Blog":
      return `https://www.google.com/search?q=${encodeURIComponent(`site:codeforces.com/blog ${q}`)}`;
    default:
      return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;
  }
}

function normalizeSource(raw?: string): StudyResource["source"] {
  const s = (raw || "").toLowerCase();
  if (s.includes("youtube") || s.includes("video")) return "YouTube";
  if (s.includes("usaco")) return "USACO Guide";
  if (s.includes("cp-alg") || s.includes("cp alg")) return "CP-Algorithms";
  if (s.includes("edu")) return "CF Edu";
  if (s.includes("blog") || s.includes("codeforces")) return "Codeforces Blog";
  return "YouTube";
}

function skillTierLabel(rating: number): string {
  if (rating < 1100) return "Beginner (800–1100)";
  if (rating < 1400) return "Pupil (1100–1400)";
  if (rating < 1600) return "Specialist (1400–1600)";
  if (rating < 1900) return "Expert (1600–1900)";
  return "Advanced (1900+)";
}

function buildDynamicFallbackResources(
  tags: string[],
  profile: CFProfile,
  settings: UserSettings,
  missedProblem?: ContestProblemSlot
): StudyResource[] {
  const primaryTag = tags[0] || "greedy";
  const tier = skillTierLabel(profile.rating);
  const levelKw =
    profile.rating < 1200
      ? "beginner intuition"
      : profile.rating < 1500
        ? "Div 2 C techniques"
        : "advanced proof and patterns";

  const resources: StudyResource[] = [];

  if (missedProblem) {
    const pid = `${missedProblem.contestId}${missedProblem.index}`;
    resources.push({
      id: `dyn-yt-${pid}`,
      source: "YouTube",
      kind: "video",
      title: `Codeforces ${pid} (${missedProblem.name}) Walkthrough & Idea`,
      durationLabel: `Video · ${tier}`,
      url: buildSafeDynamicUrl(
        "YouTube",
        `Codeforces ${pid} ${missedProblem.name} editorial solution ${settings.preferredLanguage}`
      ),
      tag: primaryTag,
      whyForYou: `Targeted walkthrough for the exact problem (${pid}) you missed in your last round.`,
      isDynamic: true,
    });
  } else {
    resources.push({
      id: `dyn-yt-${primaryTag}-${profile.rating}`,
      source: "YouTube",
      kind: "video",
      title: `${primaryTag.toUpperCase()} for ${tier} — Visual Patterns`,
      durationLabel: `Video · ${tier}`,
      url: buildSafeDynamicUrl(
        "YouTube",
        `codeforces ${primaryTag} ${levelKw} tutorial ${settings.preferredLanguage}`
      ),
      tag: primaryTag,
      whyForYou: `Matched to your ${profile.rating} ${profile.rank} level so it focuses on ${levelKw}.`,
      isDynamic: true,
    });
  }

  const docSource: StudyResource["source"] =
    profile.rating < 1400 ? "USACO Guide" : "CP-Algorithms";
  resources.push({
    id: `dyn-doc-${primaryTag}-${profile.rating}`,
    source: docSource,
    kind: "article",
    title: `${primaryTag.toUpperCase()} Guide (${tier})`,
    durationLabel: `Guide · ${tier}`,
    url: buildSafeDynamicUrl(
      docSource,
      `${primaryTag} ${profile.rating < 1400 ? "bronze silver" : "algorithms proofs"}`
    ),
    tag: primaryTag,
    whyForYou:
      profile.rating < 1400
        ? "Clear step-by-step examples without heavy mathematical proofs."
        : "Formal invariants and edge-case patterns for Div.2 C/D.",
    isDynamic: true,
  });

  if (settings.learningFormat === "docs") {
    return resources.reverse();
  }
  return resources;
}

function extractProblemIdFromPrompt(prompt: string): string | null {
  const urlMatch = prompt.match(/codeforces\.com\/(?:contest|problemset\/problem)\/(\d{1,5})\/(?:problem\/)?([a-zA-Z]\d?)/i);
  if (urlMatch) return `${urlMatch[1]}${urlMatch[2].toUpperCase()}`;
  const idMatch = prompt.match(/\b(\d{1,5}[a-zA-Z]\d?)\b/);
  if (idMatch) {
    // Avoid matching ratings like 1200E? Ratings are pure numbers; 1985E or 4A has a letter suffix.
    // Avoid matching things like "200ms" or "64mb" or "10s" or "1d" / "2d" / "3d"
    const raw = idMatch[1].toUpperCase();
    if (!/^\d+(MS|MB|KB|GB|S|D|H|X|K)$/.test(raw)) {
      return raw;
    }
  }
  return null;
}

function extractRequestedLanguage(
  prompt: string,
  fallback: string
): string {
  const lower = prompt.toLowerCase();
  if (/\b(c\+\+|cpp|c\+\+20|c\+\+17)\b/.test(lower)) return "C++20";
  if (/\b(python|py|python3)\b/.test(lower)) return "Python 3";
  if (/\bjava\b/.test(lower)) return "Java";
  if (/\brust\b/.test(lower)) return "Rust";
  return fallback || "C++20";
}

function extractRequestedCount(prompt: string): number | null {
  const lower = prompt.toLowerCase();

  // Explicit digit before up to 3 modifier words + problem noun
  // e.g. "1 ques", "1 easy dp question", "give me 2 problems", "only 1 q"
  const digitNoun = lower.match(
    /\b([1-9])\s+(?:[a-z0-9+.-]+\s+){0,3}(?:ques(?:tion)?s?|probs?|problems?|qs?)\b/
  );
  if (digitNoun) return Number(digitNoun[1]);

  // "just 1", "only 2", "give me 1", "1 more"
  const shortDigit = lower.match(
    /\b(?:just|only|give\s+me|send\s+me|need|want|pick|another)\s+([1-9])\b/
  );
  if (shortDigit) return Number(shortDigit[1]);

  const moreDigit = lower.match(/\b([1-9])\s+more\b/);
  if (moreDigit) return Number(moreDigit[1]);

  // Word numbers before problem noun: "one question", "two dp problems", "a problem", "an easier problem", "another problem"
  const wordMap: Record<string, number> = {
    a: 1,
    an: 1,
    another: 1,
    single: 1,
    one: 1,
    two: 2,
    three: 3,
    four: 4,
    five: 5,
    six: 6,
  };
  const wordNoun = lower.match(
    /\b(a|an|another|single|one|two|three|four|five|six)\s+(?:[a-z0-9+.-]+\s+){0,3}(?:ques(?:tion)?|prob|problem|q)s?\b/
  );
  if (wordNoun && wordMap[wordNoun[1]]) {
    return wordMap[wordNoun[1]];
  }

  return null;
}

function detectIntent(
  prompt: string,
  profile: CFProfile,
  analytics: CFAnalyticsData,
  settings: UserSettings,
  maxProblemsPerReply: number,
  recentHistory: { role: "user" | "assistant"; content: string }[] = []
) {
  const lower = prompt.toLowerCase();
  const maxCap = Math.max(1, Math.min(10, maxProblemsPerReply || 3));
  const explicitCount = extractRequestedCount(prompt);
  const clampCount = (n: number) => Math.max(0, Math.min(maxCap, n));

  // Extract problem ID from current prompt, or inherit from recent conversation (e.g. "just solve it")
  let targetProblemId = extractProblemIdFromPrompt(prompt);
  if (!targetProblemId && recentHistory.length > 0) {
    for (let i = recentHistory.length - 1; i >= 0; i--) {
      const found = extractProblemIdFromPrompt(recentHistory[i].content);
      if (found) {
        targetProblemId = found;
        break;
      }
    }
  }
  const requestedLanguage = extractRequestedLanguage(
    prompt,
    settings.preferredLanguage
  );

  const tagMap: Record<string, string> = {
    dp: "dp",
    "dynamic programming": "dp",
    tree: "trees",
    trees: "trees",
    reroot: "trees",
    graph: "graphs",
    graphs: "graphs",
    dfs: "graphs",
    bfs: "graphs",
    dijkstra: "shortest paths",
    greedy: "greedy",
    constructive: "constructive algorithms",
    bitmask: "bitmasks",
    bitwise: "bitmasks",
    xor: "bitmasks",
    "binary search": "binary search",
    "two pointer": "two pointers",
    "number theory": "number theory",
    math: "math",
    "segment tree": "data structures",
    "data structure": "data structures",
    string: "strings",
    strings: "strings",
    sort: "sortings",
    implementation: "implementation",
  };

  const detectedTags: string[] = [];
  for (const [kw, tag] of Object.entries(tagMap)) {
    if (lower.includes(kw) && !detectedTags.includes(tag)) {
      detectedTags.push(tag);
    }
  }

  const baseRating = Math.max(800, Math.round(profile.rating / 100) * 100);
  const weakTags = analytics.tagStats
    .filter((t) => t.isWeak)
    .map((t) => t.tag);
  const latestContest = analytics.contests[0];

  const asksForResources =
    /\b(doc|docs|video|videos|guide|guides|tutorial|tutorials|article|articles|resource|resources|youtube|blog|read|watch)\b/.test(
      lower
    );

  const asksForPracticeProblems =
    explicitCount !== null ||
    /\b(practice|drill|problem\s*set|queue|problems|questions|ques|probs)\b/.test(
      lower
    ) ||
    (!asksForResources && /\b(give\s+me|send\s+me|pick|recommend|suggest)\b/.test(lower));

  // 0. Direct Code / Solution Request
  // Matches: "give me the code for 1985E", "c++ solution for 4A", "solve 2247A", "just solve it", "answer for 1760A"
  const asksForCode =
    (/\b(code|solution|implement|implementation|template|snippet|program|soln)\b/.test(
      lower
    ) ||
      /^\s*(?:just\s+)?solve\s+(?:it|this|\d{1,5}[a-z]\d?)\b/.test(lower) ||
      /\b(?:just\s+solve\s+it|solve\s+it\s+for\s+me|full\s+solution|give\s+(?:me\s+)?(?:the\s+)?answer|answer\s+(?:for|of|to)\s+\d{1,5}[a-z]\d?)\b/.test(
        lower
      )) &&
    !/\b(without|no)\s+(giving\s+away\s+)?(the\s+)?code\b/.test(lower);

  if (asksForCode) {
    return {
      mode: "code_request" as const,
      contextLabel: targetProblemId
        ? `${targetProblemId} · ${requestedLanguage} Code`
        : `${requestedLanguage} Code`,
      minRating: baseRating,
      maxRating: baseRating + 200,
      tags: detectedTags,
      avoidTags: [] as string[],
      count: 0,
      includeResources: asksForResources,
      targetProblemId,
      requestedLanguage,
    };
  }

  // 0.5. Direct Explanation / Hint / Concept / Debug / Strategy Question (no forced problems or docs)
  const asksForHintOrExplain =
    /\b(hint|explain|what\s+is|what\s+are|how\s+does|how\s+do|how\s+to|why\s+does|why\s+is|why\s+am|difference\s+between|time\s+complexity|space\s+complexity|debug|tle|mle|wa|rte|overflow|proof|intuition|approach|editorial|idea\s+for)\b/.test(
      lower
    ) ||
    (targetProblemId !== null && !/\bsimilar\b/.test(lower));

  if (
    asksForHintOrExplain &&
    explicitCount === null &&
    !/\b(practice\s+problems|starter\s+problems|give\s+me.*problems|recommend.*problems)\b/.test(
      lower
    )
  ) {
    return {
      mode: "explain_or_hint" as const,
      contextLabel: targetProblemId
        ? `Hint & Idea · ${targetProblemId}`
        : detectedTags.length > 0
          ? `${detectedTags[0].toUpperCase()} Explanation`
          : "Coach Answer",
      minRating: baseRating,
      maxRating: baseRating + 200,
      tags: detectedTags,
      avoidTags: [] as string[],
      count: 0,
      includeResources: asksForResources,
      targetProblemId,
      requestedLanguage,
    };
  }

  // 1. Streak / Chill / Quick-Win / Low-Energy Mode
  if (
    /streak|keep.*going|continue.*streak|quick|not feeling|chill|easy|normal|tired|low energy|confidence|light|relax|warm ?up/.test(
      lower
    )
  ) {
    const chillMax = Math.max(900, baseRating);
    const chillMin = Math.max(800, baseRating - 200);
    return {
      mode: "chill" as const,
      contextLabel: lower.includes("streak")
        ? "Quick Streak-Saver Set"
        : "Mood-Calibrated Confidence Set",
      minRating: chillMin,
      maxRating: chillMax,
      tags:
        detectedTags.length > 0
          ? detectedTags
          : ["implementation", "math", "greedy", "strings"],
      avoidTags:
        detectedTags.length > 0
          ? []
          : profile.rating < 1300
            ? ["dp", "bitmasks", "trees", "graphs", "data structures"]
            : [],
      count: clampCount(explicitCount ?? Math.min(2, maxCap)),
      includeResources: asksForResources,
      targetProblemId,
      requestedLanguage,
    };
  }

  // 2. Post-Contest Review & Interactive Upsolve Mode
  if (
    /contest|round|upsolve|didn'?t go|not good|gone good|failed|missed|only (one|1|two|2)|diagnosis/.test(
      lower
    )
  ) {
    const contestWeakTags =
      latestContest?.weakTopics.map((w) => w.tagKey) ?? [];
    const missedSlotTags =
      latestContest?.problems
        .filter((p) => p.status === "FAILED" || p.status === "UPSOLVE")
        .flatMap((p) => p.tags.map((t) => t.toLowerCase())) ?? [];
    const chosenTags =
      detectedTags.length > 0
        ? detectedTags
        : missedSlotTags.length > 0
          ? Array.from(new Set(missedSlotTags)).slice(0, 2)
          : contestWeakTags.length > 0
            ? contestWeakTags
            : weakTags.slice(0, 2);

    return {
      mode: "contest_review" as const,
      contextLabel: latestContest
        ? `${latestContest.contestName.replace("Codeforces ", "")} Interactive Review`
        : "Post-Contest Review",
      minRating: Math.max(800, baseRating - 100),
      maxRating: Math.min(
        2400,
        Math.max(
          baseRating + 200,
          Math.min(settings.targetRating, baseRating + 300)
        )
      ),
      tags:
        chosenTags.length > 0 ? chosenTags : ["greedy", "math", "implementation"],
      avoidTags: [] as string[],
      count: clampCount(explicitCount ?? Math.min(settings.dailyProblemGoal || 3, maxCap)),
      includeResources: asksForResources || explicitCount === null,
      targetProblemId,
      requestedLanguage,
    };
  }

  // 3. Stretch / Rank Push Mode
  if (/stretch|push|target|specialist|expert|master|harder|climb/.test(lower)) {
    return {
      mode: "stretch" as const,
      contextLabel: `Target ${settings.targetRating} Stretch Queue`,
      minRating: Math.max(900, baseRating + 100),
      maxRating: Math.min(
        2600,
        Math.max(
          baseRating + 200,
          Math.min(settings.targetRating, baseRating + 400)
        )
      ),
      tags:
        detectedTags.length > 0
          ? detectedTags
          : weakTags.length > 0
            ? weakTags.slice(0, 2)
            : ["dp", "greedy", "binary search"],
      avoidTags: [] as string[],
      count: clampCount(explicitCount ?? Math.min(2, maxCap)),
      includeResources: asksForResources,
      targetProblemId,
      requestedLanguage,
    };
  }

  // 4. General Conversational / Question-only Fallback (if user didn't ask for problems or resources)
  if (!asksForPracticeProblems && !asksForResources && detectedTags.length === 0) {
    return {
      mode: "explain_or_hint" as const,
      contextLabel: "Monodot Coach",
      minRating: baseRating,
      maxRating: baseRating + 200,
      tags: [] as string[],
      avoidTags: [] as string[],
      count: 0,
      includeResources: false,
      targetProblemId,
      requestedLanguage,
    };
  }

  // 5. Topic Help / Targeted Drill Mode
  const topicMin = Math.max(800, baseRating - 100);
  const topicMax =
    /hard|struggl|confus|don'?t understand|weak|basic|beginner|help/.test(lower)
      ? Math.max(1000, baseRating + 100)
      : Math.max(1100, baseRating + 200);

  // If user asked purely for a video/guide without asking for problems, don't force problems!
  const defaultCount =
    asksForResources && !asksForPracticeProblems
      ? 0
      : clampCount(explicitCount ?? Math.min(settings.dailyProblemGoal || 3, maxCap));

  return {
    mode: "targeted" as const,
    contextLabel:
      detectedTags.length > 0
        ? `${detectedTags[0].toUpperCase()} Coach`
        : "Personalized Practice",
    minRating: topicMin,
    maxRating: topicMax,
    tags:
      detectedTags.length > 0
        ? detectedTags
        : weakTags.length > 0
          ? weakTags.slice(0, 2)
          : ["greedy", "math"],
    avoidTags: [] as string[],
    count: defaultCount,
    // Only include study resources when explicitly asked OR when user asks for general topic help without specifying an exact problem count
    includeResources:
      asksForResources ||
      (explicitCount === null &&
        /learn|study|struggl|confus|weak|beginner|help|roadmap/.test(lower)),
    targetProblemId,
    requestedLanguage,
  };
}

interface StructuredCoachOutput {
  coachMessage?: string;
  guidingQuestion?: string;
  codeBlock?: {
    title?: string;
    language?: string;
    code?: string;
    complexity?: string;
  };
  dynamicResources?: {
    title?: string;
    source?: string;
    kind?: "video" | "article";
    searchQuery?: string;
    whyForYou?: string;
    durationLabel?: string;
    tag?: string;
  }[];
  problemNotes?: Record<string, string>;
}

function tryParseJson(raw: string): StructuredCoachOutput | null {
  try {
    const cleaned = raw
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    return JSON.parse(cleaned) as StructuredCoachOutput;
  } catch {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start >= 0 && end > start) {
      try {
        return JSON.parse(raw.slice(start, end + 1)) as StructuredCoachOutput;
      } catch {
        return null;
      }
    }
    return null;
  }
}

export async function POST(req: NextRequest) {
  const reqStartedAt = Date.now();
  try {
    if (!checkChatRateLimit(req)) {
      return NextResponse.json(
        {
          error:
            "You're sending prompts too quickly. Please wait a few seconds and try again.",
        },
        { status: 429 }
      );
    }

    const body = await req.json();
    const {
      prompt: rawPrompt,
      profile,
      analytics: rawAnalytics,
      settings,
      excludeProblemIds = [],
      recentHistory = [],
      maxProblemsPerReply = 3,
    } = body as {
      prompt: string;
      profile: CFProfile;
      analytics?: CFAnalyticsData;
      settings: UserSettings;
      excludeProblemIds?: string[];
      recentHistory?: { role: "user" | "assistant"; content: string }[];
      maxProblemsPerReply?: number;
    };

    if (!rawPrompt || !rawPrompt.trim()) {
      return NextResponse.json(
        { error: "Please enter a training prompt." },
        { status: 400 }
      );
    }

    const prompt = rawPrompt.trim().slice(0, 600);
    const analytics: CFAnalyticsData = rawAnalytics ?? {
      solvedTodayCount: 0,
      totalSolvedCount: 0,
      solvedProblemIds: [],
      attemptedProblemMap: {},
      last5AvgPerf: profile?.rating ?? 1200,
      momentumDelta: 0,
      contests: [],
      tagStats: [],
      speedByIndex: [],
      verdicts: {
        ac: 0,
        wa: 0,
        tle: 0,
        rte: 0,
        mle: 0,
        other: 0,
        earlyWaCount: 0,
        estimatedPenaltyLoss: 0,
      },
      ratingBuckets: [],
      activityByDay: {},
    };

    // Server-side enforcement: maintenanceMode, suspension, per-user AI disable, and daily quota
    const guard = await enforceAiAccessAndQuota(
      req,
      profile?.handle || "",
      settings?.timezone || "Asia/Kolkata"
    );
    if (!guard.allowed) {
      return NextResponse.json(
        { error: guard.error || "Access restricted." },
        { status: guard.status || 403 }
      );
    }

    const strictGuardrail = guard.adminConfig.strictCfOnlyGuardrail !== false;
    if (strictGuardrail && OFF_TOPIC_PATTERNS.some((rx) => rx.test(prompt))) {
      return NextResponse.json({
        contextLabel: "CF-Only Scope Guardrail",
        message:
          "Monodot is dedicated strictly to **Codeforces & Competitive Programming**. Ask me for mood-calibrated CF problems, post-contest failure diagnostics, topic tutorials (DP, Graphs, Trees, Greedy, Bitmasks), or an upsolve roadmap!",
        resources: [],
        problems: [],
      });
    }

    const effectiveMaxProblems =
      typeof guard.adminConfig.maxProblemsPerReply === "number"
        ? guard.adminConfig.maxProblemsPerReply
        : maxProblemsPerReply;

    const intent = detectIntent(
      prompt,
      profile,
      analytics,
      settings,
      effectiveMaxProblems,
      recentHistory
    );

    // Record anonymized topic trend for dynamic prompt suggestions
    const trendTopic = classifyPromptTopic(prompt, intent.mode, intent.tags);
    recordPromptTrend(trendTopic);

    const latestContest = analytics.contests[0];
    const missedContestSlots =
      latestContest?.problems.filter(
        (p) => p.status === "FAILED" || p.status === "UPSOLVE"
      ) ?? [];
    const primaryMissedSlot =
      missedContestSlots.find((p) => p.status === "FAILED") ??
      missedContestSlots[0];

    // In contest_review mode, put the user's ACTUAL missed contest problem first!
    const priorityProblems: RecommendedProblem[] = [];
    if (intent.mode === "contest_review" && primaryMissedSlot) {
      const pid = `${primaryMissedSlot.contestId}${primaryMissedSlot.index}`;
      priorityProblems.push({
        problemId: pid,
        contestId: primaryMissedSlot.contestId,
        index: primaryMissedSlot.index,
        name: primaryMissedSlot.name,
        rating: primaryMissedSlot.rating ?? Math.max(900, profile.rating),
        tags: primaryMissedSlot.tags.slice(0, 3),
        url: `https://codeforces.com/contest/${primaryMissedSlot.contestId}/problem/${primaryMissedSlot.index}`,
        isContestUpsolve: true,
        whyRecommended:
          primaryMissedSlot.wrongAttempts > 0
            ? `You had ${primaryMissedSlot.wrongAttempts} WA on this in ${latestContest.contestName.replace("Codeforces ", "")} — upsolve this first.`
            : `Next unsolved problem from ${latestContest.contestName.replace("Codeforces ", "")} — right at your growth edge.`,
      });
    }

    const excludeSet = new Set<string>([
      ...(analytics.solvedProblemIds ?? []),
      ...excludeProblemIds,
    ]);
    // Don't exclude the missed contest problem if we explicitly prioritized it
    for (const pp of priorityProblems) {
      excludeSet.delete(pp.problemId);
    }

    // Build a unique per-user seed so two different users asking the exact same prompt get distinct problems
    const todayIso = new Date().toISOString().slice(0, 10);
    const userSeed = `${profile.handle.toLowerCase()}:${profile.rating}:${settings.targetRating}:${todayIso}:${prompt.slice(0, 48).toLowerCase()}`;

    // Only fetch Codeforces practice problems when the user actually asked for problems (count > 0)
    const recommendedProblems: RecommendedProblem[] =
      intent.count > 0
        ? await findRecommendedCFProblems({
            minRating: intent.minRating,
            maxRating: intent.maxRating,
            preferredTags: intent.tags,
            avoidTags: intent.avoidTags,
            excludeIds: excludeSet,
            count: intent.count,
            userSeed,
            priorityProblems,
          })
        : [];

    // Build sensible defaults in case Gemini is unavailable or JSON parsing fails
    let coachDiagnosis = "";
    let guidingQuestion: string | undefined;
    let codeBlock: ChatCodeBlock | undefined;
    let resources: StudyResource[] = intent.includeResources
      ? buildDynamicFallbackResources(
          intent.tags,
          profile,
          settings,
          intent.mode === "contest_review" ? primaryMissedSlot : undefined
        )
      : [];

    if (intent.mode === "code_request") {
      coachDiagnosis =
        "AI Coach is temporarily busy generating code — please try again in a few seconds (or paste the problem statement if it's a very recent Codeforces problem).";
    } else if (intent.mode === "explain_or_hint") {
      coachDiagnosis =
        "AI Coach is temporarily busy — please retry your question in a few seconds.";
    } else if (intent.mode === "chill") {
      coachDiagnosis = `Let's keep your streak alive without stress, **${profile.handle}**. I picked **${recommendedProblems.length} clean ${intent.minRating}–${intent.maxRating} ${recommendedProblems.length === 1 ? "problem" : "problems"}** with straightforward ${settings.preferredLanguage} logic so you can get a quick win today.`;
    } else if (intent.mode === "contest_review" && latestContest) {
      if (primaryMissedSlot) {
        const pid = `${primaryMissedSlot.contestId}${primaryMissedSlot.index}`;
        coachDiagnosis = `Tough rounds happen — let's turn **${latestContest.contestName}** into rating gain. Your biggest opportunity was **${pid} (${primaryMissedSlot.name})**${primaryMissedSlot.wrongAttempts > 0 ? ` where you hit ${primaryMissedSlot.wrongAttempts} WA` : ""}. Before checking any editorial, let's break down what tripped you up on ${pid}${recommendedProblems.length > 0 ? ", then reinforce with the practice below" : ""}.`;
        guidingQuestion = `For ${pid} (${primaryMissedSlot.name}), what approach did you try first, and which test case or edge case broke it?`;
      } else {
        coachDiagnosis = `Let's review **${latestContest.contestName}** and sharpen the exact topics that slowed you down.`;
      }
    } else if (intent.mode === "stretch") {
      coachDiagnosis = `Built a **${intent.minRating}–${intent.maxRating}** stretch ${recommendedProblems.length === 1 ? "problem" : "set"} pushing **${profile.handle}** toward **${settings.targetRankLabel} (${settings.targetRating})**. Prove your key observation before coding in ${settings.preferredLanguage}.`;
    } else if (recommendedProblems.length > 0) {
      coachDiagnosis = `Picked **${recommendedProblems.length} ${intent.tags.length > 0 ? intent.tags.join(" & ").toUpperCase() + " " : ""}${recommendedProblems.length === 1 ? "problem" : "problems"}** calibrated for your **${profile.rating} ${profile.rank}** level.`;
    } else {
      coachDiagnosis = `Here are the best resources for **${(intent.tags[0] || "your topic").toUpperCase()}** tailored to your **${profile.rating} ${profile.rank}** level.`;
    }

    // If the user is asking about a specific problem ID, check if we have its exact stored statement in Supabase/cache
    const targetStatement = intent.targetProblemId
      ? await getStoredStatement(intent.targetProblemId)
      : null;
    const targetStatementContext = targetStatement
      ? `\nEXACT STORED PROBLEM STATEMENT FOR ${targetStatement.problemId} ("${targetStatement.name}", ${targetStatement.timeLimit}, ${targetStatement.memoryLimit}):
${targetStatement.statement.join("\n\n")}
${targetStatement.inputSpec ? `Input: ${targetStatement.inputSpec}` : ""}
${targetStatement.outputSpec ? `Output: ${targetStatement.outputSpec}` : ""}
${
  targetStatement.samples.length > 0
    ? `Sample 1 Input:\n${targetStatement.samples[0].input}\nSample 1 Output:\n${targetStatement.samples[0].output}`
    : ""
}\n`
      : "";

    const apiKey = process.env.GEMINI_API_KEY;
    let aiEngine = "fallback";
    let geminiDebugError: string | undefined;

    if (apiKey && apiKey.trim().length > 10) {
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
      const genAI = new GoogleGenerativeAI(apiKey.trim());

      const contestContext = latestContest
        ? `${latestContest.contestName} (Rank #${latestContest.rank}, Delta ${latestContest.ratingDelta >= 0 ? `+${latestContest.ratingDelta}` : latestContest.ratingDelta}). Solved: ${
            latestContest.problems
              .filter((p) => p.status === "AC")
              .map((p) => `${p.contestId}${p.index} ${p.name}`)
              .join(", ") || "None"
          }. Missed/Failed: ${
            missedContestSlots
              .map(
                (p) =>
                  `${p.contestId}${p.index} "${p.name}" [rating ${p.rating ?? "?"}, tags: ${p.tags.join("/")}, wrongAttempts: ${p.wrongAttempts}]`
              )
              .join("; ") || "None"
          }.`
        : "No recent rated contest recorded.";

      const tagSummary =
        analytics.tagStats
          .slice(0, 6)
          .map(
            (t) =>
              `${t.displayName}: ${t.solved} solved (${t.accuracy}% acc${t.isWeak ? ", WEAK" : ""})`
          )
          .join("; ") || "No tag history yet";

      const historyText =
        recentHistory.length > 0
          ? recentHistory
              .slice(-4)
              .map((m) => `${m.role === "user" ? "User" : "Coach"}: ${m.content}`)
              .join("\n")
          : "None (first turn today)";

      const modeGuidance =
        intent.mode === "code_request"
          ? `The user explicitly asked for CODE / SOLUTION (${intent.targetProblemId ? `for Codeforces ${intent.targetProblemId}` : "for an algorithm/topic"}) in ${intent.requestedLanguage}.
- If you know the exact problem statement of ${intent.targetProblemId || "this problem"} with high confidence, populate "codeBlock" with complete, clean, bug-free, fast-I/O ${intent.requestedLanguage} code and explain the approach concisely in "coachMessage".
- IMPORTANT: If ${intent.targetProblemId || "this problem"} is a brand-new or unfamiliar Codeforces problem whose exact statement you do NOT know for sure, DO NOT make up a fake solution or generic advice — honestly tell the user you don't have the statement for ${intent.targetProblemId} in memory yet and ask them to paste the problem statement here so you can solve it immediately.
- Leave "dynamicResources" as [] unless the user explicitly asked for a video/guide. Leave "guidingQuestion" as "".`
          : intent.mode === "explain_or_hint"
            ? `The user is asking a direct question, explanation, debugging help, or hint (${intent.targetProblemId ? `about Codeforces ${intent.targetProblemId}` : "about a CP concept"}).
- Answer their EXACT question directly, naturally, and thoroughly in "coachMessage" (use short paragraphs or bullet points if helpful; do NOT force a rigid template).
- Only include "codeBlock" if a short code snippet genuinely helps explain the concept.
- Leave "dynamicResources" as [] unless includeResources is true (${intent.includeResources}).`
            : `The user wants practice problems or coaching (mode=${intent.mode}, selectedProblemsCount=${recommendedProblems.length}).
- Answer naturally according to what they asked. If they asked for ${recommendedProblems.length} problem(s), reference that exact count — never pretend there are 3 problems if only 1 was selected.
- Include ${intent.includeResources ? "1 to 2" : "0"} items in "dynamicResources" (prefer ${settings.learningFormat === "video" ? "YouTube videos" : settings.learningFormat === "docs" ? "USACO Guide / CP-Algorithms / Codeforces Blog articles" : "1 YouTube video + 1 article"}).`;

      const sysPrompt = `You are Monodot AI Coach, a sharp, adaptive, Codeforces-only competitive programming coach.
Return ONLY valid JSON matching this schema (no markdown fences, no extra text):
{
  "coachMessage": "Direct, natural, personalized answer tailored to the user's exact question. Use **bold** for emphasis and newlines for readability. Do NOT include raw URLs.",
  "guidingQuestion": "Optional 1-sentence follow-up question ONLY when it genuinely helps (leave empty string otherwise).",
  "codeBlock": {
    "title": "Short title e.g. Codeforces 1985E — C++20 Solution (OMIT this entire object unless code is requested or helpful)",
    "language": "${intent.requestedLanguage}",
    "code": "Complete, properly indented code with \\n newlines",
    "complexity": "e.g. O(N log N) time · O(N) space"
  },
  "dynamicResources": [
    {
      "title": "Specific video or article title tailored to THIS user's rating tier (${skillTierLabel(profile.rating)})",
      "source": "YouTube | USACO Guide | CP-Algorithms | CF Edu | Codeforces Blog",
      "kind": "video | article",
      "searchQuery": "Highly specific search query suited to a ${profile.rating}-rated ${profile.rank} using ${intent.requestedLanguage}.",
      "whyForYou": "1 short sentence explaining why this suits THIS user's exact rating/weakness.",
      "durationLabel": "e.g. 12 min video · Beginner",
      "tag": "primary topic tag"
    }
  ],
  "problemNotes": {
    "<problemId>": "1 crisp sentence explaining why this specific problem fits this user right now (no spoilers)."
  }
}

Mode Instructions:
${modeGuidance}

Context:
- User Profile: handle=${profile.handle}, rating=${profile.rating} (${profile.rank}), goal=${settings.targetRating} (${settings.targetRankLabel}), language=${intent.requestedLanguage}.
- User Tag Performance: ${tagSummary}.
- Latest Contest Telemetry: ${contestContext}
- Selected practice problems attached below your message: ${recommendedProblems.length > 0 ? recommendedProblems.map((p) => `${p.problemId} "${p.name}" (rating ${p.rating}, tags: ${p.tags.join("/")}${p.isContestUpsolve ? ", MISSED IN LAST CONTEST" : ""})`).join(" | ") : "None (do not mention any attached problem list)"}.${targetStatementContext}
- Recent Conversation Today:
${historyText}

User's latest message: "${prompt}"`;

      for (const modelName of candidateModels) {
        try {
          const model = genAI.getGenerativeModel({
            model: modelName,
            generationConfig: {
              temperature: intent.mode === "code_request" ? 0.25 : 0.5,
              maxOutputTokens: 4096,
              responseMimeType: "application/json",
            },
          });
          const result = await model.generateContent(sysPrompt);
          const text = result.response.text()?.trim();
          if (text) {
            const parsed = tryParseJson(text);
            if (parsed?.coachMessage) {
              coachDiagnosis = parsed.coachMessage.trim();
              if (parsed.guidingQuestion && parsed.guidingQuestion.trim()) {
                guidingQuestion = parsed.guidingQuestion.trim();
              } else if (
                intent.mode === "chill" ||
                intent.mode === "code_request"
              ) {
                guidingQuestion = undefined;
              }

              if (
                parsed.codeBlock &&
                typeof parsed.codeBlock.code === "string" &&
                parsed.codeBlock.code.trim().length > 0
              ) {
                codeBlock = {
                  title: parsed.codeBlock.title?.trim(),
                  language:
                    parsed.codeBlock.language?.trim() ||
                    intent.requestedLanguage,
                  code: parsed.codeBlock.code.replace(/\r\n/g, "\n").trim(),
                  complexity: parsed.codeBlock.complexity?.trim(),
                };
              }

              if (
                intent.includeResources &&
                Array.isArray(parsed.dynamicResources) &&
                parsed.dynamicResources.length > 0
              ) {
                resources = parsed.dynamicResources
                  .slice(0, 2)
                  .map((r, idx) => {
                    const src = normalizeSource(r.source);
                    const kind: "video" | "article" =
                      r.kind === "video" || src === "YouTube"
                        ? "video"
                        : "article";
                    const query =
                      r.searchQuery ||
                      `${r.title || intent.tags[0] || "codeforces"} ${skillTierLabel(profile.rating)}`;
                    return {
                      id: `dyn-${Date.now()}-${idx}`,
                      source: src,
                      kind,
                      title:
                        r.title?.trim() ||
                        `${(r.tag || intent.tags[0] || "CP").toUpperCase()} Guide`,
                      durationLabel:
                        r.durationLabel?.trim() ||
                        `${kind === "video" ? "Video" : "Guide"} · ${skillTierLabel(profile.rating)}`,
                      url: buildSafeDynamicUrl(src, query),
                      tag: r.tag?.trim() || intent.tags[0] || "codeforces",
                      whyForYou: r.whyForYou?.trim(),
                      isDynamic: true,
                    };
                  });
              }

              if (parsed.problemNotes && typeof parsed.problemNotes === "object") {
                for (const prob of recommendedProblems) {
                  const note = parsed.problemNotes[prob.problemId];
                  if (note && typeof note === "string" && !prob.whyRecommended) {
                    prob.whyRecommended = note.trim();
                  }
                }
              }

              aiEngine = modelName;
              geminiDebugError = undefined;
              break;
            } else if (!text.trim().startsWith("{")) {
              // Graceful fallback ONLY if Gemini returned plain markdown (never dump raw truncated JSON!)
              const fenced = text.match(/```([a-zA-Z0-9+#.-]*)\n([\s\S]*?)```/);
              if (fenced) {
                codeBlock = {
                  title: intent.targetProblemId
                    ? `Codeforces ${intent.targetProblemId} — ${intent.requestedLanguage}`
                    : `${intent.requestedLanguage} Solution`,
                  language: fenced[1]?.trim() || intent.requestedLanguage,
                  code: fenced[2].trim(),
                };
                const prose = text.replace(fenced[0], "").trim();
                coachDiagnosis =
                  prose ||
                  `Here is the **${intent.requestedLanguage}** solution:`;
              } else {
                coachDiagnosis = text;
              }
              aiEngine = modelName;
              geminiDebugError = undefined;
              break;
            } else {
              // Truncated/malformed JSON — try next model in candidateModels
              geminiDebugError = `Truncated JSON from ${modelName}`;
            }
          }
        } catch (geminiErr) {
          geminiDebugError =
            geminiErr instanceof Error ? geminiErr.message : String(geminiErr);
        }
      }
      if (geminiDebugError) {
        console.error("[Monodot Gemini Error]", geminiDebugError);
      }
    }

    // Non-blocking real telemetry log into Supabase Postgres
    void logPlatformEvent({
      actor: profile?.handle || "anonymous",
      category: "ai_prompt",
      action: intent.mode,
      detail: {
        handle: profile?.handle,
        rating: profile?.rating,
        engine: aiEngine,
        topic: trendTopic,
        latencyMs: Date.now() - reqStartedAt,
        problemsCount: recommendedProblems.length,
        resourcesCount: resources.length,
      },
    });

    return NextResponse.json({
      engine: aiEngine,
      ...(process.env.NODE_ENV !== "production" && geminiDebugError
        ? { geminiDebugError }
        : {}),
      contextLabel: intent.contextLabel,
      message: coachDiagnosis,
      guidingQuestion,
      codeBlock,
      resources,
      problems: recommendedProblems,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate coach plan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
