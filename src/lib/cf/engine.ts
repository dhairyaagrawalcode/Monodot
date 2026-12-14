import {
  CFAnalyticsData,
  CFProfile,
  ContestProblemSlot,
  ContestSummary,
  IndexSpeedStat,
  RatingBucket,
  RecommendedProblem,
  SolvedSubmission,
  TagStat,
  VerdictBreakdown,
} from "@/types/monodot";

interface RawCFProblem {
  contestId: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
}

interface RawCFSubmission {
  id: number;
  contestId?: number;
  creationTimeSeconds: number;
  relativeTimeSeconds: number;
  problem: RawCFProblem;
  author: {
    participantType: string;
  };
  verdict?: string;
  passedTestCount: number;
  programmingLanguage?: string;
  timeConsumedMillis?: number;
  memoryConsumedBytes?: number;
}

interface RawCFRatingChange {
  contestId: number;
  contestName: string;
  handle: string;
  rank: number;
  ratingUpdateTimeSeconds: number;
  oldRating: number;
  newRating: number;
}

const FALLBACK_PROBLEMS: RawCFProblem[] = [
  { contestId: 1985, index: "E", name: "Secret Box", rating: 1300, tags: ["math", "brute force", "implementation"] },
  { contestId: 1979, index: "C", name: "Earning on Bets", rating: 1400, tags: ["bitmasks", "greedy", "math", "number theory"] },
  { contestId: 1992, index: "D", name: "Test of Love", rating: 1200, tags: ["dp", "greedy", "implementation"] },
  { contestId: 1992, index: "C", name: "Gorilla and Permutation", rating: 900, tags: ["constructive algorithms", "greedy", "math"] },
  { contestId: 1996, index: "C", name: "Sort", rating: 1200, tags: ["dp", "Implementation", "strings"] },
  { contestId: 1986, index: "D", name: "Mathematical Problem", rating: 1400, tags: ["dp", "greedy", "math"] },
  { contestId: 1980, index: "C", name: "Sofia and the Lost Operations", rating: 1300, tags: ["data structures", "greedy"] },
  { contestId: 1974, index: "C", name: "Beautiful Triple Pairs", rating: 1400, tags: ["combinatorics", "data structures"] },
  { contestId: 1999, index: "E", name: "Triple Operations", rating: 1300, tags: ["dp", "math"] },
  { contestId: 1991, index: "C", name: "Absolute Zero", rating: 1300, tags: ["bitmasks", "constructive algorithms", "greedy"] },
  { contestId: 1989, index: "C", name: "Two Movies", rating: 1400, tags: ["greedy", "math"] },
  { contestId: 1987, index: "C", name: "Basil's Garden", rating: 1200, tags: ["dp", "greedy"] },
  { contestId: 1984, index: "C1", name: "Magnitude (Easy Version)", rating: 1300, tags: ["dp", "greedy"] },
  { contestId: 1982, index: "C", name: "Boring Day", rating: 1200, tags: ["dp", "greedy", "two pointers"] },
  { contestId: 1978, index: "C", name: "Manhattan Permutations", rating: 1300, tags: ["constructive algorithms", "greedy", "two pointers"] },
  { contestId: 1971, index: "E", name: "Find the Car", rating: 1500, tags: ["binary search", "math"] },
  { contestId: 1955, index: "C", name: "Inhabitant of the Deep Sea", rating: 1300, tags: ["greedy", "implementation", "two pointers"] },
  { contestId: 1948, index: "C", name: "Arrow Path", rating: 1300, tags: ["dfs and similar", "graphs", "shortest paths", "dp"] },
  { contestId: 1931, index: "D", name: "Divisible Pairs", rating: 1300, tags: ["combinatorics", "math", "number theory"] },
  { contestId: 1927, index: "D", name: "Find the Different Ones!", rating: 1300, tags: ["binary search", "data structures", "dp", "greedy"] },
  { contestId: 1921, index: "D", name: "Very Different Array", rating: 1100, tags: ["greedy", "sortings", "two pointers"] },
  { contestId: 1915, index: "E", name: "Romantic Glasses", rating: 1300, tags: ["data structures", "greedy", "math"] },
  { contestId: 1914, index: "D", name: "Three Activities", rating: 1200, tags: ["brute force", "dp", "greedy", "sortings"] },
  { contestId: 1907, index: "D", name: "Jumping Through Segments", rating: 1400, tags: ["binary search", "greedy"] },
  { contestId: 1899, index: "E", name: "Queue Sort", rating: 1300, tags: ["greedy", "implementation", "sortings"] },
  { contestId: 1883, index: "G1", name: "Dances (Easy version)", rating: 1400, tags: ["binary search", "greedy", "two pointers"] },
  { contestId: 1873, index: "F", name: "Money Trees", rating: 1300, tags: ["binary search", "greedy", "two pointers"] },
  { contestId: 1857, index: "D", name: "Strong Vertices", rating: 1300, tags: ["math", "sortings", "trees"] },
  { contestId: 1843, index: "D", name: "Apple Tree", rating: 1200, tags: ["combinatorics", "dfs and similar", "dp", "trees"] },
  { contestId: 1833, index: "E", name: "Round Dance", rating: 1600, tags: ["dfs and similar", "dsu", "graphs"] },
  { contestId: 1829, index: "F", name: "Forever Winter", rating: 1300, tags: ["dfs and similar", "graphs", "math"] },
  { contestId: 1807, index: "G2", name: "Subsequence Addition (Hard Version)", rating: 1100, tags: ["dp", "greedy", "sortings"] },
  { contestId: 1791, index: "E", name: "Negatives and Positives", rating: 1100, tags: ["dp", "greedy", "sortings"] },
  { contestId: 1997, index: "D", name: "Maximize the Root", rating: 1500, tags: ["binary search", "dfs and similar", "dp", "trees"] },
  { contestId: 1988, index: "C", name: "Increasing Sequence with Fixed OR", rating: 1300, tags: ["bitmasks", "greedy"] },
  { contestId: 1981, index: "B", name: "Turtle and an Infinite Sequence", rating: 1300, tags: ["bitmasks", "math"] },
  { contestId: 1976, index: "C", name: "Job Interview", rating: 1600, tags: ["binary search", "dp", "greedy"] },
  { contestId: 1973, index: "B", name: "Cat, Fox and the Lonely Array", rating: 1300, tags: ["binary search", "bitmasks", "two pointers"] },
  { contestId: 1968, index: "D", name: "Permutation Game", rating: 1300, tags: ["brute force", "dfs and similar", "graphs", "greedy"] },
  { contestId: 1950, index: "E", name: "Nearly Shortest Repeating Substring", rating: 1500, tags: ["brute force", "number theory", "strings"] },
];

declare global {
  var __monodotProblemCache:
    | { fetchedAt: number; problems: RawCFProblem[] }
    | undefined;
}

export async function getCFProblemset(): Promise<RawCFProblem[]> {
  const now = Date.now();
  if (
    globalThis.__monodotProblemCache &&
    now - globalThis.__monodotProblemCache.fetchedAt < 1000 * 60 * 60
  ) {
    return globalThis.__monodotProblemCache.problems;
  }

  try {
    const res = await fetch("https://codeforces.com/api/problemset.problems", {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) throw new Error(`CF problemset HTTP ${res.status}`);
    const json = await res.json();
    if (json.status === "OK" && json.result?.problems?.length) {
      const problems: RawCFProblem[] = json.result.problems;
      globalThis.__monodotProblemCache = { fetchedAt: now, problems };
      return problems;
    }
  } catch {
    // fallback gracefully
  }
  return FALLBACK_PROBLEMS;
}

export interface RawCFUser {
  handle: string;
  rating?: number;
  maxRating?: number;
  rank?: string;
  maxRank?: string;
  titlePhoto?: string;
  firstName?: string;
  organization?: string;
}

export async function fetchCFUser(handle: string): Promise<RawCFUser> {
  const clean = handle.trim();
  const res = await fetch(
    `https://codeforces.com/api/user.info?handles=${encodeURIComponent(clean)}`,
    { cache: "no-store" }
  );
  const json = await res.json();
  if (json.status !== "OK" || !json.result?.[0]) {
    throw new Error(json.comment || `Codeforces handle "${clean}" not found.`);
  }
  return json.result[0] as RawCFUser;
}

function formatDateInTz(epochSeconds: number, timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date(epochSeconds * 1000));
  } catch {
    return new Date(epochSeconds * 1000).toISOString().slice(0, 10);
  }
}

function formatMinutesMMSS(seconds: number): string {
  const totalMins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  if (totalMins >= 60) {
    const hrs = Math.floor(totalMins / 60);
    const mins = totalMins % 60;
    return `${hrs}h ${String(mins).padStart(2, "0")}m`;
  }
  return `${String(totalMins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

const CORE_TAGS: { key: string; label: string; matchers: string[] }[] = [
  { key: "dp", label: "DP", matchers: ["dp"] },
  { key: "graphs", label: "Graphs", matchers: ["graphs", "dfs and similar", "shortest paths", "dsu"] },
  { key: "greedy", label: "Greedy", matchers: ["greedy"] },
  { key: "binary search", label: "Binary Search", matchers: ["binary search"] },
  { key: "trees", label: "Trees", matchers: ["trees"] },
  { key: "bitmasks", label: "Bitmasks", matchers: ["bitmasks"] },
  { key: "number theory", label: "Number Theory", matchers: ["number theory", "combinatorics"] },
  { key: "constructive algorithms", label: "Constructive", matchers: ["constructive algorithms"] },
  { key: "data structures", label: "Data Structures", matchers: ["data structures"] },
  { key: "two pointers", label: "Two Pointers", matchers: ["two pointers"] },
];

const WEAK_TOPIC_NOTES: Record<string, string> = {
  dp: "State transition invariants break when overlapping subproblems require prefix/suffix optimization.",
  trees: "Subtree state transitions stall when parent-child contribution must be inverted or rerooted.",
  bitmasks: "Repeated off-by-one bit shifts on parity-constrained or XOR-prefix constructive arrays.",
  greedy: "Unproven local choice fails on adversarial edge cases without sorting or exchange invariant.",
  graphs: "Cycle handling and visited-state invariants cause WA/TLE on sparse multi-component graphs.",
  "binary search": "Monotonic predicate boundary off-by-one on extreme search space endpoints.",
  "number theory": "Modular inverse, GCD decomposition, or overflow on intermediate divisor checks.",
  "constructive algorithms": "Parity or invariant edge cases missed on small N / boundary constructions.",
  "data structures": "Range query updates or map/multiset overhead exceeding time limits.",
  "two pointers": "Window shrink condition invalidates monotonicity when elements have mixed signs.",
};

async function fetchCFJsonWithRetry<T>(
  url: string,
  retries = 2
): Promise<{ status: string; result?: T; comment?: string }> {
  for (let attempt = 0; attempt <= retries; attempt++) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      const data = (await res.json()) as {
        status: string;
        result?: T;
        comment?: string;
      };
      if (data?.status === "OK") {
        return data;
      }
      const comment = (data?.comment || "").toLowerCase();
      const isRateLimited =
        res.status === 429 ||
        res.status === 503 ||
        comment.includes("call limit") ||
        comment.includes("too many");
      if (isRateLimited && attempt < retries) {
        await new Promise((r) => setTimeout(r, 650 * (attempt + 1)));
        continue;
      }
      return data;
    } catch {
      if (attempt < retries) {
        await new Promise((r) => setTimeout(r, 650 * (attempt + 1)));
        continue;
      }
    }
  }
  return { status: "FAILED" };
}

export async function syncCFProfileAndAnalytics(
  handle: string,
  timezone = "Asia/Kolkata",
  targetRating = 1600,
  googleEmail = "",
  preFetchedUser?: RawCFUser
): Promise<{ profile: CFProfile; analytics: CFAnalyticsData }> {
  const cleanHandle = handle.trim();
  const userRaw = preFetchedUser ?? (await fetchCFUser(cleanHandle));

  // Fetch problemset (cached) + user.status & user.rating with retry-on-rate-limit
  // Stagger slightly so Codeforces never drops user.status with "Call limit exceeded"
  const problemsetPromise = getCFProblemset();
  const statusRes = await fetchCFJsonWithRetry<RawCFSubmission[]>(
    `https://codeforces.com/api/user.status?handle=${encodeURIComponent(cleanHandle)}&from=1&count=1500`,
    2
  );
  await new Promise((r) => setTimeout(r, 260));
  const ratingRes = await fetchCFJsonWithRetry<RawCFRatingChange[]>(
    `https://codeforces.com/api/user.rating?handle=${encodeURIComponent(cleanHandle)}`,
    2
  );
  const problemset = await problemsetPromise;

  const currentRating = typeof userRaw.rating === "number" ? userRaw.rating : 0;
  const maxRating =
    typeof userRaw.maxRating === "number" ? userRaw.maxRating : currentRating;

  const profile: CFProfile = {
    handle: userRaw.handle,
    rating: currentRating,
    maxRating,
    rank: userRaw.rank
      ? capitalizeRank(userRaw.rank)
      : currentRating > 0
        ? rankFromRating(currentRating)
        : "Unrated",
    maxRank: userRaw.maxRank
      ? capitalizeRank(userRaw.maxRank)
      : maxRating > 0
        ? rankFromRating(maxRating)
        : "Unrated",
    avatar: userRaw.titlePhoto,
    firstName: userRaw.firstName,
    organization: userRaw.organization,
    isVerified: true,
    googleEmail,
    lastSyncedAt: new Date().toISOString(),
  };

  const ratings: RawCFRatingChange[] =
    ratingRes.status === "OK" && Array.isArray(ratingRes.result)
      ? ratingRes.result
      : [];
  const submissions: RawCFSubmission[] =
    statusRes.status === "OK" && Array.isArray(statusRes.result)
      ? statusRes.result
      : [];

  // Index problemset by contestId
  const problemsByContest = new Map<number, RawCFProblem[]>();
  for (const p of problemset) {
    if (!p.contestId) continue;
    const arr = problemsByContest.get(p.contestId) ?? [];
    arr.push(p);
    problemsByContest.set(p.contestId, arr);
  }

  const todayKey = formatDateInTz(Math.floor(Date.now() / 1000), timezone);
  const solvedSet = new Set<string>();
  const solvedTodaySet = new Set<string>();
  const solvedSubmissionsMap = new Map<string, SolvedSubmission>();
  const wrongCountByProblem: Record<string, number> = {};
  const problemRatings = new Map<string, number>();
  const activityByDay: Record<string, number> = {};
  const firstAcDayByProblem = new Map<string, string>();

  // Verdicts
  const verdicts: VerdictBreakdown = {
    ac: 0,
    wa: 0,
    tle: 0,
    rte: 0,
    mle: 0,
    other: 0,
    earlyWaCount: 0,
    estimatedPenaltyLoss: 0,
  };

  // Speed by index in CONTESTANT submissions
  const contestSolveMinutesByIndex: Record<string, number[]> = {
    A: [],
    B: [],
    C: [],
    D: [],
    E: [],
  };

  // Tag stats accumulators
  const tagAttempts = new Map<
    string,
    { solvedSet: Set<string>; attemptedSet: Set<string>; acSubs: number; totalSubs: number; ratings: number[] }
  >();
  for (const ct of CORE_TAGS) {
    tagAttempts.set(ct.key, {
      solvedSet: new Set(),
      attemptedSet: new Set(),
      acSubs: 0,
      totalSubs: 0,
      ratings: [],
    });
  }

  // Group submissions by contestId for contest deep-dives
  const subsByContest = new Map<number, RawCFSubmission[]>();

  for (const sub of submissions) {
    if (!sub.problem) continue;
    const pid = `${sub.problem.contestId ?? 0}${sub.problem.index}`;
    const dayKey = formatDateInTz(sub.creationTimeSeconds, timezone);
    activityByDay[dayKey] = (activityByDay[dayKey] ?? 0) + 1;

    if (sub.contestId) {
      const list = subsByContest.get(sub.contestId) ?? [];
      list.push(sub);
      subsByContest.set(sub.contestId, list);
    }

    const v = sub.verdict ?? "OTHER";
    if (v === "OK") {
      verdicts.ac++;
      solvedSet.add(pid);
      // submissions are newest-first, so overwriting keeps the first calendar day this unique problem was solved
      firstAcDayByProblem.set(pid, dayKey);
      if (sub.problem.contestId && !solvedSubmissionsMap.has(pid)) {
        solvedSubmissionsMap.set(pid, {
          submissionId: sub.id,
          problemId: pid,
          contestId: sub.problem.contestId,
          index: sub.problem.index,
          name: sub.problem.name,
          rating: sub.problem.rating,
          tags: (sub.problem.tags ?? []).slice(0, 4),
          language: sub.programmingLanguage || "C++",
          runtimeMs: sub.timeConsumedMillis ?? 0,
          memoryKb: Math.round((sub.memoryConsumedBytes ?? 0) / 1024),
          submittedAt: sub.creationTimeSeconds,
          problemUrl: `https://codeforces.com/contest/${sub.problem.contestId}/problem/${sub.problem.index}`,
          submissionUrl: `https://codeforces.com/contest/${sub.problem.contestId}/submission/${sub.id}`,
        });
      }
      if (sub.problem.rating) {
        problemRatings.set(pid, sub.problem.rating);
      }
      if (dayKey === todayKey) {
        solvedTodaySet.add(pid);
      }
      const baseIdx = sub.problem.index?.[0]?.toUpperCase();
      if (
        sub.author?.participantType === "CONTESTANT" &&
        baseIdx &&
        contestSolveMinutesByIndex[baseIdx] &&
        sub.relativeTimeSeconds > 0 &&
        sub.relativeTimeSeconds < 18000
      ) {
        contestSolveMinutesByIndex[baseIdx].push(
          Math.max(1, Math.round(sub.relativeTimeSeconds / 60))
        );
      }
    } else {
      wrongCountByProblem[pid] = (wrongCountByProblem[pid] ?? 0) + 1;
      if (v === "WRONG_ANSWER") {
        verdicts.wa++;
        if (sub.passedTestCount <= 1) verdicts.earlyWaCount++;
      } else if (v === "TIME_LIMIT_EXCEEDED") {
        verdicts.tle++;
      } else if (v === "RUNTIME_ERROR") {
        verdicts.rte++;
      } else if (v === "MEMORY_LIMIT_EXCEEDED") {
        verdicts.mle++;
      } else {
        verdicts.other++;
      }
    }

    // Attribute tags
    const pTags = (sub.problem.tags ?? []).map((t) => t.toLowerCase());
    for (const ct of CORE_TAGS) {
      if (ct.matchers.some((m) => pTags.includes(m))) {
        const entry = tagAttempts.get(ct.key)!;
        entry.attemptedSet.add(pid);
        entry.totalSubs++;
        if (v === "OK") {
          entry.solvedSet.add(pid);
          entry.acSubs++;
          if (sub.problem.rating) entry.ratings.push(sub.problem.rating);
        }
      }
    }
  }

  // Penalty cost estimate across last 10 contests
  const recent10Ratings = ratings.slice(-10);
  let recentContestEarlyWAs = 0;
  for (const rc of recent10Ratings) {
    const cSubs = (subsByContest.get(rc.contestId) ?? []).filter(
      (s) => s.author?.participantType === "CONTESTANT"
    );
    for (const s of cSubs) {
      if (s.verdict && s.verdict !== "OK") recentContestEarlyWAs++;
    }
  }
  verdicts.estimatedPenaltyLoss = Math.min(
    140,
    Math.max(12, recentContestEarlyWAs * 6)
  );

  // Build TagStats
  const tagStats: TagStat[] = CORE_TAGS.map((ct) => {
    const entry = tagAttempts.get(ct.key)!;
    const solved = entry.solvedSet.size;
    const attempted = Math.max(solved, entry.attemptedSet.size);
    const accuracy =
      entry.totalSubs > 0
        ? Math.round((entry.acSubs / entry.totalSubs) * 100)
        : 0;
    const maxR =
      entry.ratings.length > 0 ? Math.max(...entry.ratings) : 0;
    const avgR =
      entry.ratings.length > 0
        ? Math.round(
            entry.ratings.reduce((a, b) => a + b, 0) / entry.ratings.length
          )
        : 0;
    const isWeak =
      (entry.totalSubs >= 3 && accuracy < 55) ||
      (maxR > 0 && maxR < currentRating - 50) ||
      solved === 0;
    return {
      tag: ct.key,
      displayName: ct.label,
      solved,
      attempted,
      accuracy,
      maxRating: maxR,
      avgRating: avgR,
      isWeak,
    };
  }).sort((a, b) => b.attempted - a.attempted);

  // Speed by index
  const speedByIndex: IndexSpeedStat[] = ["A", "B", "C", "D", "E"].map(
    (idx) => {
      const arr = contestSolveMinutesByIndex[idx] ?? [];
      const avgMinutes =
        arr.length > 0
          ? Math.round(arr.reduce((a, b) => a + b, 0) / arr.length)
          : idx === "A"
          ? 7
          : idx === "B"
          ? 20
          : idx === "C"
          ? 48
          : idx === "D"
          ? 74
          : 95;
      return {
        index: idx,
        avgMinutes,
        solvedCount: arr.length,
      };
    }
  );

  // Rating bucket histogram
  const bucketCounts = new Map<number, number>();
  for (let r = 800; r <= 2200; r += 100) bucketCounts.set(r, 0);
  for (const [, r] of problemRatings) {
    const clamped = Math.min(2200, Math.max(800, Math.round(r / 100) * 100));
    bucketCounts.set(clamped, (bucketCounts.get(clamped) ?? 0) + 1);
  }
  const ratingBuckets: RatingBucket[] = Array.from(bucketCounts.entries()).map(
    ([rating, count]) => ({ rating, count })
  );

  // Build recent Contests (newest first, up to 12)
  const recentContestsRaw = [...ratings].reverse().slice(0, 12);
  const contests: ContestSummary[] = recentContestsRaw.map((rc) => {
    const delta = rc.newRating - rc.oldRating;
    const estPerf = Math.max(800, rc.oldRating + delta * 4);
    const catalogProblems = [...(problemsByContest.get(rc.contestId) ?? [])].sort(
      (a, b) => a.index.localeCompare(b.index)
    );
    const contestSubs = subsByContest.get(rc.contestId) ?? [];

    const letters =
      catalogProblems.length > 0
        ? catalogProblems.slice(0, 5)
        : (["A", "B", "C", "D", "E"].map((idx, i) => ({
            contestId: rc.contestId,
            index: idx,
            name: `Problem ${idx}`,
            rating: 800 + i * 250,
            tags: i === 2 ? ["bitmasks", "greedy"] : i === 3 ? ["dp", "trees"] : ["implementation"],
          })) as RawCFProblem[]);

    let upsolveAssigned = 0;
    const slots: ContestProblemSlot[] = letters.map((p) => {
      const pSubs = contestSubs.filter((s) => s.problem?.index === p.index);
      const acSub = pSubs.find(
        (s) => s.verdict === "OK" && s.author?.participantType === "CONTESTANT"
      ) ?? pSubs.find((s) => s.verdict === "OK");
      const wrongAttempts = pSubs.filter(
        (s) =>
          s.verdict !== "OK" &&
          (!acSub || s.creationTimeSeconds <= acSub.creationTimeSeconds)
      ).length;

      if (acSub) {
        return {
          index: p.index,
          name: p.name,
          contestId: rc.contestId,
          rating: p.rating,
          tags: p.tags ?? [],
          status: "AC",
          solveTimeFormatted:
            acSub.relativeTimeSeconds > 0 && acSub.relativeTimeSeconds < 36000
              ? formatMinutesMMSS(acSub.relativeTimeSeconds)
              : "Upsolved",
          solveTimeMinutes:
            acSub.relativeTimeSeconds > 0
              ? Math.round(acSub.relativeTimeSeconds / 60)
              : undefined,
          wrongAttempts,
        };
      }

      if (wrongAttempts > 0) {
        upsolveAssigned++;
        return {
          index: p.index,
          name: p.name,
          contestId: rc.contestId,
          rating: p.rating,
          tags: p.tags ?? [],
          status: "FAILED",
          wrongAttempts,
        };
      }

      if (upsolveAssigned < 2 && (p.rating ?? 1500) <= Math.max(targetRating + 100, currentRating + 350)) {
        upsolveAssigned++;
        return {
          index: p.index,
          name: p.name,
          contestId: rc.contestId,
          rating: p.rating,
          tags: p.tags ?? [],
          status: "UPSOLVE",
          wrongAttempts: 0,
        };
      }

      return {
        index: p.index,
        name: p.name,
        contestId: rc.contestId,
        rating: p.rating,
        tags: p.tags ?? [],
        status: "UNATTEMPTED",
        wrongAttempts: 0,
      };
    });

    // Derive 2 weak topics exposed by failed/upsolve problems in this contest
    const missedTags: string[] = [];
    for (const sl of slots) {
      if (sl.status === "FAILED" || sl.status === "UPSOLVE") {
        for (const t of sl.tags) {
          if (!missedTags.includes(t.toLowerCase())) {
            missedTags.push(t.toLowerCase());
          }
        }
      }
    }

    const mappedKeys: string[] = [];
    for (const mt of missedTags) {
      const found = CORE_TAGS.find((c) => c.matchers.includes(mt));
      if (found && !mappedKeys.includes(found.key)) {
        mappedKeys.push(found.key);
      }
    }
    for (const fallbackTag of tagStats.filter((t) => t.isWeak).map((t) => t.tag)) {
      if (mappedKeys.length >= 2) break;
      if (!mappedKeys.includes(fallbackTag)) mappedKeys.push(fallbackTag);
    }
    if (mappedKeys.length === 0) mappedKeys.push("greedy", "dp");

    const weakTopics = mappedKeys.slice(0, 2).map((tk) => {
      const ts = tagStats.find((x) => x.tag === tk);
      return {
        topic: ts ? `${ts.displayName} & Invariants` : capitalizeRank(tk),
        tagKey: tk,
        accuracy: ts?.accuracy || 48,
        solved: ts?.solved || 8,
        attempted: Math.max(ts?.attempted || 17, 1),
        note:
          WEAK_TOPIC_NOTES[tk] ??
          "Key observations & edge-case invariants needed at this rating tier.",
      };
    });

    return {
      contestId: rc.contestId,
      contestName: rc.contestName,
      rank: rc.rank,
      oldRating: rc.oldRating,
      newRating: rc.newRating,
      ratingDelta: delta,
      estimatedPerformance: estPerf,
      ratingUpdateTimeSeconds: rc.ratingUpdateTimeSeconds,
      problems: slots,
      weakTopics,
    };
  });

  const last5 = contests.slice(0, 5);
  const last5AvgPerf =
    last5.length > 0
      ? Math.round(
          last5.reduce((acc, c) => acc + c.estimatedPerformance, 0) /
            last5.length
        )
      : currentRating;
  const momentumDelta = last5AvgPerf - currentRating;

  // Clean attemptedProblemMap to only problems not yet solved
  const attemptedOnlyMap: Record<string, number> = {};
  for (const [pid, count] of Object.entries(wrongCountByProblem)) {
    if (!solvedSet.has(pid)) {
      attemptedOnlyMap[pid] = count;
    }
  }

  const solvedSubmissions: SolvedSubmission[] = Array.from(
    solvedSubmissionsMap.values()
  )
    .sort((a, b) => b.submittedAt - a.submittedAt)
    .slice(0, 200);

  const solvedByDay: Record<string, number> = {};
  for (const dayKey of firstAcDayByProblem.values()) {
    solvedByDay[dayKey] = (solvedByDay[dayKey] ?? 0) + 1;
  }

  return {
    profile,
    analytics: {
      solvedTodayCount: solvedTodaySet.size,
      totalSolvedCount: solvedSet.size,
      solvedProblemIds: Array.from(solvedSet),
      solvedSubmissions,
      attemptedProblemMap: attemptedOnlyMap,
      last5AvgPerf,
      momentumDelta,
      contests,
      tagStats,
      speedByIndex,
      verdicts,
      ratingBuckets,
      activityByDay,
      solvedByDay,
    },
  };
}

function stableHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function getProblemFamilyKey(contestId: number, index: string): string {
  // Collapse A1/A2, C1/C2, D1/D2 into the same base problem family
  const baseLetter = index.replace(/[0-9]+$/g, "").toUpperCase() || index;
  return `${contestId}-${baseLetter}`;
}

export async function findRecommendedCFProblems(opts: {
  minRating: number;
  maxRating: number;
  preferredTags: string[];
  excludeIds: Set<string>;
  count: number;
  userSeed?: string;
  avoidTags?: string[];
  priorityProblems?: RecommendedProblem[];
}): Promise<RecommendedProblem[]> {
  const problemset = await getCFProblemset();
  const normTags = opts.preferredTags.map((t) => t.toLowerCase());
  const avoidTags = (opts.avoidTags ?? []).map((t) => t.toLowerCase());
  const seed = opts.userSeed || "default";

  const picked: RecommendedProblem[] = [];
  const usedContests = new Set<number>();
  const usedFamilies = new Set<string>();
  const usedIds = new Set<string>(opts.excludeIds);

  // 1. Include priority problems first (e.g., missed problems from user's latest contest)
  if (opts.priorityProblems && opts.priorityProblems.length > 0) {
    for (const pp of opts.priorityProblems) {
      if (picked.length >= opts.count) break;
      if (usedIds.has(pp.problemId)) continue;
      picked.push(pp);
      usedIds.add(pp.problemId);
      usedContests.add(pp.contestId);
      usedFamilies.add(getProblemFamilyKey(pp.contestId, pp.index));
    }
  }

  const remainingNeeded = opts.count - picked.length;
  if (remainingNeeded <= 0) return picked;

  const candidates = problemset.filter((p) => {
    if (!p.rating || !p.contestId) return false;
    const pid = `${p.contestId}${p.index}`;
    if (usedIds.has(pid)) return false;
    if (p.rating < opts.minRating || p.rating > opts.maxRating) return false;
    // Prefer modern CF rounds (contestId >= 1500)
    if (p.contestId < 1500) return false;
    return true;
  });

  // Compute target ladder steps so multi-problem sets progress smoothly in difficulty
  const midRating = Math.round((opts.minRating + opts.maxRating) / 200) * 100;

  const scored = candidates.map((p) => {
    const pid = `${p.contestId}${p.index}`;
    const pTags = (p.tags ?? []).map((t) => t.toLowerCase());
    const tagOverlap =
      normTags.length > 0
        ? pTags.filter((t) => normTags.includes(t)).length
        : 1;
    const avoidPenalty =
      avoidTags.length > 0
        ? pTags.filter((t) => avoidTags.includes(t)).length * 4
        : 0;
    // Slight preference for modern contests without always returning the exact top 3 newest
    const recencyScore = Math.min(2.2, (p.contestId - 1500) / 350);
    // Per-user deterministic jitter so two users asking the same prompt get distinct problems
    const personalJitter = stableHash(`${seed}:${pid}`) * 3.4;
    // Penalize Easy/Hard split versions slightly unless needed
    const splitPenalty = /[12]$/.test(p.index) ? 0.6 : 0;
    const ratingCloseness =
      1 - Math.min(1, Math.abs((p.rating ?? midRating) - midRating) / 600);

    return {
      p,
      score:
        tagOverlap * 8.5 +
        recencyScore +
        ratingCloseness * 1.2 +
        personalJitter -
        avoidPenalty -
        splitPenalty,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  // Pick diverse problems: max 1 per contestId, never A1 + A2 together, varied ratings if possible
  const usedRatings = new Map<number, number>();
  for (const { p } of scored) {
    if (picked.length >= opts.count) break;
    const fam = getProblemFamilyKey(p.contestId, p.index);
    if (usedFamilies.has(fam) || usedContests.has(p.contestId)) continue;

    // Encourage rating variety when span >= 200
    const r = p.rating ?? opts.minRating;
    if (
      opts.maxRating - opts.minRating >= 200 &&
      (usedRatings.get(r) ?? 0) >= Math.ceil(opts.count / 2) &&
      scored.length > 15
    ) {
      continue;
    }

    picked.push({
      problemId: `${p.contestId}${p.index}`,
      contestId: p.contestId,
      index: p.index,
      name: p.name,
      rating: r,
      tags: (p.tags ?? []).slice(0, 3),
      url: `https://codeforces.com/contest/${p.contestId}/problem/${p.index}`,
    });
    usedFamilies.add(fam);
    usedContests.add(p.contestId);
    usedRatings.set(r, (usedRatings.get(r) ?? 0) + 1);
  }

  // Second pass without rating variety constraint if we still need more
  if (picked.length < opts.count) {
    for (const { p } of scored) {
      if (picked.length >= opts.count) break;
      const pid = `${p.contestId}${p.index}`;
      const fam = getProblemFamilyKey(p.contestId, p.index);
      if (usedIds.has(pid) || usedFamilies.has(fam)) continue;
      picked.push({
        problemId: pid,
        contestId: p.contestId,
        index: p.index,
        name: p.name,
        rating: p.rating ?? opts.minRating,
        tags: (p.tags ?? []).slice(0, 3),
        url: `https://codeforces.com/contest/${p.contestId}/problem/${p.index}`,
      });
      usedIds.add(pid);
      usedFamilies.add(fam);
    }
  }

  if (picked.length > 0) {
    // Sort non-upsolve problems gently from easier to harder
    const upsolves = picked.filter((x) => x.isContestUpsolve);
    const fresh = picked
      .filter((x) => !x.isContestUpsolve)
      .sort((a, b) => a.rating - b.rating);
    return [...upsolves, ...fresh];
  }

  // Fallback if filter was too tight
  return FALLBACK_PROBLEMS.filter(
    (p) => !usedIds.has(`${p.contestId}${p.index}`)
  )
    .slice(0, opts.count)
    .map((p) => ({
      problemId: `${p.contestId}${p.index}`,
      contestId: p.contestId,
      index: p.index,
      name: p.name,
      rating: p.rating ?? 1300,
      tags: p.tags.slice(0, 3),
      url: `https://codeforces.com/contest/${p.contestId}/problem/${p.index}`,
    }));
}

export function rankFromRating(rating: number): string {
  if (rating < 1200) return "Newbie";
  if (rating < 1400) return "Pupil";
  if (rating < 1600) return "Specialist";
  if (rating < 1900) return "Expert";
  if (rating < 2100) return "Candidate Master";
  if (rating < 2400) return "Master";
  return "Grandmaster";
}

function capitalizeRank(rank: string): string {
  return rank
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : ""))
    .join(" ");
}
