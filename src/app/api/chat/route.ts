import { NextRequest, NextResponse } from "next/server";
import { GoogleGenerativeAI } from "@google/generative-ai";
import { findRecommendedCFProblems } from "@/lib/cf/engine";
import {
  classifyPromptTopic,
  recordPromptTrend,
} from "@/lib/prompts/trending";
import { logPlatformEvent } from "@/lib/supabase/telemetry";
import {
  CFAnalyticsData,
  CFProfile,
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

function detectIntent(
  prompt: string,
  profile: CFProfile,
  analytics: CFAnalyticsData,
  settings: UserSettings
) {
  const lower = prompt.toLowerCase();

  const countMatch = lower.match(
    /\b([1-6])\s*(?:normal|chill|easy|hard|stretch|practice|quick|streak)?\s*(?:ques|questions|problems|probs)\b/
  );
  const count = countMatch
    ? Number(countMatch[1])
    : settings.dailyProblemGoal || 3;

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

  // 1. Streak / Chill / Quick-Win / Low-Energy Mode (MUST run before generic fallback!)
  if (
    /streak|keep.*going|continue.*streak|quick|not feeling|chill|easy|normal|tired|low energy|confidence|light|relax|warm ?up/.test(
      lower
    )
  ) {
    const chillMax = Math.max(900, Math.min(baseRating, baseRating + 0));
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
      count: countMatch ? Number(countMatch[1]) : 2,
      includeResources: /doc|video|learn|study|topic|guide|help|explain/.test(
        lower
      ),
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
        Math.max(baseRating + 200, Math.min(settings.targetRating, baseRating + 300))
      ),
      tags:
        chosenTags.length > 0 ? chosenTags : ["greedy", "math", "implementation"],
      avoidTags: [] as string[],
      count: countMatch ? Number(countMatch[1]) : 3,
      includeResources: true,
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
        Math.max(baseRating + 200, Math.min(settings.targetRating, baseRating + 400))
      ),
      tags:
        detectedTags.length > 0
          ? detectedTags
          : weakTags.length > 0
            ? weakTags.slice(0, 2)
            : ["dp", "greedy", "binary search"],
      avoidTags: [] as string[],
      count: countMatch ? Number(countMatch[1]) : 2,
      includeResources: true,
    };
  }

  // 4. Topic Help / Targeted Drill Mode
  const topicMin =
    /hard|struggl|confus|don'?t understand|weak|basic|beginner|help/.test(lower)
      ? Math.max(800, baseRating - 100)
      : Math.max(800, baseRating - 100);
  const topicMax =
    /hard|struggl|confus|don'?t understand|weak|basic|beginner|help/.test(lower)
      ? Math.max(1000, baseRating + 100)
      : Math.max(1100, baseRating + 200);

  return {
    mode: "targeted" as const,
    contextLabel:
      detectedTags.length > 0
        ? `${detectedTags[0].toUpperCase()} Personalized Coach`
        : "Personalized Practice Set",
    minRating: topicMin,
    maxRating: topicMax,
    tags:
      detectedTags.length > 0
        ? detectedTags
        : weakTags.length > 0
          ? weakTags.slice(0, 2)
          : ["greedy", "math"],
    avoidTags: [] as string[],
    count,
    includeResources: true,
  };
}

interface StructuredCoachOutput {
  coachMessage?: string;
  guidingQuestion?: string;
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
    } = body as {
      prompt: string;
      profile: CFProfile;
      analytics?: CFAnalyticsData;
      settings: UserSettings;
      excludeProblemIds?: string[];
      recentHistory?: { role: "user" | "assistant"; content: string }[];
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

    if (OFF_TOPIC_PATTERNS.some((rx) => rx.test(prompt))) {
      return NextResponse.json({
        contextLabel: "CF-Only Scope Guardrail",
        message:
          "Monodot is dedicated strictly to **Codeforces & Competitive Programming**. Ask me for mood-calibrated CF problems, post-contest failure diagnostics, topic tutorials (DP, Graphs, Trees, Greedy, Bitmasks), or an upsolve roadmap!",
        resources: [],
        problems: [],
      });
    }

    const intent = detectIntent(prompt, profile, analytics, settings);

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

    const recommendedProblems = await findRecommendedCFProblems({
      minRating: intent.minRating,
      maxRating: intent.maxRating,
      preferredTags: intent.tags,
      avoidTags: intent.avoidTags,
      excludeIds: excludeSet,
      count: intent.count,
      userSeed,
      priorityProblems,
    });

    // Build sensible defaults in case Gemini is unavailable or JSON parsing fails
    let coachDiagnosis = "";
    let guidingQuestion: string | undefined;
    let resources: StudyResource[] = intent.includeResources
      ? buildDynamicFallbackResources(
          intent.tags,
          profile,
          settings,
          intent.mode === "contest_review" ? primaryMissedSlot : undefined
        )
      : [];

    if (intent.mode === "chill") {
      coachDiagnosis = `Let's keep your streak alive without stress, **${profile.handle}**. I picked **${recommendedProblems.length} clean ${intent.minRating}–${intent.maxRating} problems** with straightforward ${settings.preferredLanguage} logic so you can get a quick win today.`;
    } else if (intent.mode === "contest_review" && latestContest) {
      if (primaryMissedSlot) {
        const pid = `${primaryMissedSlot.contestId}${primaryMissedSlot.index}`;
        coachDiagnosis = `Tough rounds happen — let's turn **${latestContest.contestName}** into rating gain. Your biggest opportunity was **${pid} (${primaryMissedSlot.name})**${primaryMissedSlot.wrongAttempts > 0 ? ` where you hit ${primaryMissedSlot.wrongAttempts} WA` : ""}. Before checking any editorial, let's break down what tripped you up on ${pid}, then reinforce with the problems below.`;
        guidingQuestion = `For ${pid} (${primaryMissedSlot.name}), what approach did you try first, and which test case or edge case broke it?`;
      } else {
        coachDiagnosis = `Let's review **${latestContest.contestName}** and sharpen the exact topics that slowed you down. Start with the personalized study picks below, then tackle these ${recommendedProblems.length} problems.`;
      }
    } else if (intent.mode === "stretch") {
      coachDiagnosis = `Built a **${intent.minRating}–${intent.maxRating}** stretch set pushing **${profile.handle}** toward **${settings.targetRankLabel} (${settings.targetRating})**. Prove your key observation before coding in ${settings.preferredLanguage}.`;
    } else {
      coachDiagnosis = `Let's make **${intent.tags.join(" & ").toUpperCase()}** click for your **${profile.rating} ${profile.rank}** level. Start with the tailored video/guide below, then work through the graded problems in order.`;
    }

    const apiKey = process.env.GEMINI_API_KEY;
    let aiEngine = "fallback";
    let geminiDebugError: string | undefined;

    if (apiKey && apiKey.trim().length > 10) {
      const candidateModels = ["gemini-3.5-flash-lite"];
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

      const sysPrompt = `You are Monodot AI Coach, a sharp, empathetic, Codeforces-only competitive programming coach.
Return ONLY valid JSON matching this exact schema (no markdown fences, no extra text):
{
  "coachMessage": "2 to 4 concise, human, deeply personalized sentences. Do NOT include URLs. If mode is contest_review and the user missed a specific contest problem, explicitly reference that exact problem ID & name, diagnose the likely conceptual trap without spoiling full code, and coach them toward solving it right here.",
  "guidingQuestion": "Optional 1-sentence interactive follow-up question asking the user about their thought process on the missed problem or topic so they can solve it with you right here (omit or empty string if streak/chill mode).",
  "dynamicResources": [
    {
      "title": "Specific video or article title tailored to THIS user's rating tier (${skillTierLabel(profile.rating)}) and struggle",
      "source": "YouTube | USACO Guide | CP-Algorithms | CF Edu | Codeforces Blog",
      "kind": "video | article",
      "searchQuery": "Highly specific search query (e.g., for YouTube or USACO Guide) suited to a ${profile.rating}-rated ${profile.rank} using ${settings.preferredLanguage}. Never generic.",
      "whyForYou": "1 short sentence explaining why this suits THIS user's exact rating/weakness.",
      "durationLabel": "e.g. 12 min video · Beginner",
      "tag": "primary topic tag"
    }
  ],
  "problemNotes": {
    "<problemId>": "1 crisp sentence explaining why this specific problem fits this user right now (no spoilers)."
  }
}

Rules:
- Mode: ${intent.mode}. Include ${intent.includeResources ? "2" : "0"} items in dynamicResources (prefer ${settings.learningFormat === "video" ? "YouTube videos" : settings.learningFormat === "docs" ? "USACO Guide / CP-Algorithms / Codeforces Blog articles" : "1 YouTube video + 1 article"}).
- NEVER give the exact same generic resource to a 900 Newbie and a 1700 Expert — match depth and tone to ${profile.rating} (${profile.rank}) aiming for ${settings.targetRating} (${settings.targetRankLabel}).
- User Profile: handle=${profile.handle}, rating=${profile.rating} (${profile.rank}), goal=${settings.targetRating} (${settings.targetRankLabel}), language=${settings.preferredLanguage}.
- User Tag Performance: ${tagSummary}.
- Latest Contest Telemetry: ${contestContext}
- Problems selected for the user below your message: ${recommendedProblems.map((p) => `${p.problemId} "${p.name}" (rating ${p.rating}, tags: ${p.tags.join("/")}${p.isContestUpsolve ? ", MISSED IN LAST CONTEST" : ""})`).join(" | ")}.
- Recent Conversation Today:
${historyText}

User's latest message: "${prompt}"`;

      for (const modelName of candidateModels) {
        try {
          const model = genAI.getGenerativeModel({
            model: modelName,
            generationConfig: {
              temperature: 0.5,
              maxOutputTokens: 900,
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
              } else if (intent.mode === "chill") {
                guidingQuestion = undefined;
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
      resources,
      problems: recommendedProblems,
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to generate coach plan.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
