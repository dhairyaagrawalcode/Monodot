export type PromptTrendTopic =
  | "contest_review"
  | "streak_warmup"
  | "greedy"
  | "dp"
  | "graphs"
  | "trees"
  | "binary_search"
  | "math"
  | "bitmasks"
  | "stretch";

interface TrendBucket {
  topic: PromptTrendTopic;
  hits: number;
  lastSearchedAt: number;
}

declare global {
  var __monodotPromptTrends: Map<PromptTrendTopic, TrendBucket> | undefined;
}

const SEED_TRENDS: Record<PromptTrendTopic, number> = {
  contest_review: 18,
  streak_warmup: 15,
  greedy: 14,
  dp: 12,
  binary_search: 9,
  graphs: 8,
  stretch: 7,
  math: 6,
  trees: 5,
  bitmasks: 4,
};

function getTrendStore(): Map<PromptTrendTopic, TrendBucket> {
  if (!globalThis.__monodotPromptTrends) {
    const map = new Map<PromptTrendTopic, TrendBucket>();
    const now = Date.now();
    for (const [topic, hits] of Object.entries(SEED_TRENDS) as [
      PromptTrendTopic,
      number,
    ][]) {
      map.set(topic, { topic, hits, lastSearchedAt: now });
    }
    globalThis.__monodotPromptTrends = map;
  }
  return globalThis.__monodotPromptTrends;
}

export function classifyPromptTopic(prompt: string, mode: string, tags: string[]): PromptTrendTopic {
  const lower = prompt.toLowerCase();
  if (mode === "contest_review") return "contest_review";
  if (mode === "chill") return "streak_warmup";
  if (mode === "stretch") return "stretch";
  const firstTag = (tags[0] || "").toLowerCase();
  if (firstTag.includes("greedy") || lower.includes("greedy")) return "greedy";
  if (firstTag.includes("dp") || lower.includes("dp") || lower.includes("dynamic")) return "dp";
  if (firstTag.includes("binary") || lower.includes("binary search")) return "binary_search";
  if (firstTag.includes("tree") || lower.includes("tree")) return "trees";
  if (firstTag.includes("graph") || lower.includes("graph") || lower.includes("dfs") || lower.includes("bfs")) return "graphs";
  if (firstTag.includes("bitmask") || lower.includes("xor") || lower.includes("bit")) return "bitmasks";
  if (firstTag.includes("math") || firstTag.includes("number theory")) return "math";
  return "greedy";
}

export function recordPromptTrend(topic: PromptTrendTopic) {
  const store = getTrendStore();
  const existing = store.get(topic);
  store.set(topic, {
    topic,
    hits: (existing?.hits ?? 0) + 1,
    lastSearchedAt: Date.now(),
  });
}

export interface DynamicPromptChip {
  text: string;
  topic: PromptTrendTopic;
  isTrending?: boolean;
}

export function buildDynamicPromptChips(opts: {
  rating?: number;
  targetRating?: number;
  targetRankLabel?: string;
  weakTag?: string;
  lastContestName?: string;
  missedProblemLabel?: string;
}): DynamicPromptChip[] {
  const store = getTrendStore();
  const ranked = Array.from(store.values()).sort((a, b) => b.hits - a.hits);

  const rating = opts.rating ?? 1200;
  const targetRating = opts.targetRating ?? 1600;
  const targetRank = opts.targetRankLabel ?? "Expert";
  const weakTag = opts.weakTag || (rating < 1200 ? "Greedy" : "DP");

  const shortContest = opts.lastContestName
    ? opts.lastContestName.replace(/^Codeforces\s+/i, "").replace(/\s*\(Div\.\s*\d.*\)$/i, "")
    : null;

  const chips: DynamicPromptChip[] = [];
  const usedTopics = new Set<PromptTrendTopic>();

  // 1. Personal contest review chip if user has a recent contest
  if (shortContest) {
    chips.push({
      text: opts.missedProblemLabel
        ? `Help me upsolve ${opts.missedProblemLabel} from ${shortContest}`
        : `Review my ${shortContest} — help me fix what I missed`,
      topic: "contest_review",
    });
    usedTopics.add("contest_review");
  }

  // 2. Personal weak-topic chip tailored to this user's actual analytics
  const weakKey = weakTag.toLowerCase().includes("dp")
    ? "dp"
    : weakTag.toLowerCase().includes("tree")
      ? "trees"
      : weakTag.toLowerCase().includes("graph")
        ? "graphs"
        : weakTag.toLowerCase().includes("binary")
          ? "binary_search"
          : weakTag.toLowerCase().includes("bit")
            ? "bitmasks"
            : "greedy";

  if (!usedTopics.has(weakKey)) {
    chips.push({
      text: `${weakTag} feels hard for me — teach me with examples`,
      topic: weakKey,
    });
    usedTopics.add(weakKey);
  }

  // 3. Fill remaining slots (up to 4 total) from live platform-wide most-searched topics
  const templateForTopic = (topic: PromptTrendTopic): string => {
    switch (topic) {
      case "contest_review":
        return "Today's contest didn't go well — help me review what I missed";
      case "streak_warmup":
        return "Just want to continue my streak — give 2 quick problems";
      case "greedy":
        return rating < 1200
          ? "Greedy feels hard for me — start with basics"
          : "Div.2 C Greedy intuition & exchange arguments";
      case "dp":
        return rating < 1300
          ? "Beginner DP guide & 2 starter problems"
          : "Timed DP drill to break past my current plateau";
      case "binary_search":
        return "Binary search on answer — guide + 2 practice problems";
      case "graphs":
        return "Graph DFS/BFS patterns & curated problems";
      case "trees":
        return "Tree problems feel tricky — explain with videos";
      case "bitmasks":
        return "Bitmasks & XOR tricks for Codeforces Div.2";
      case "math":
        return "Number theory & math tricks for my rating";
      case "stretch":
        return `Stretch set toward ${targetRating} ${targetRank}`;
    }
  };

  for (const bucket of ranked) {
    if (chips.length >= 4) break;
    if (usedTopics.has(bucket.topic)) continue;
    chips.push({
      text: templateForTopic(bucket.topic),
      topic: bucket.topic,
      isTrending: true,
    });
    usedTopics.add(bucket.topic);
  }

  return chips.slice(0, 4);
}
