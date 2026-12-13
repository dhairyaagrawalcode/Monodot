"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  Radar,
  RadarChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  ArrowRight,
  Award,
  Bookmark,
  BookOpen,
  CheckCircle2,
  Clock,
  Flame,
  PlayCircle,
  Sparkles,
  Target,
  TrendingUp,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useMonodot } from "@/context/monodot-context";
import { selectResourcesForTags } from "@/lib/cf/curated-resources";
import {
  ActivitySummary,
  buildRealActivitySummary,
  CalendarDayCell,
  resolveSolvedByDay,
} from "@/lib/cf/activity";

type ProgressTab = "overview" | "contests" | "topics" | "speed" | "roadmap";
type TopicFilter = "all" | "weak" | "strong";
type TopicSort = "weakest" | "solved" | "maxRating";

interface RatingPoint {
  label: string;
  contestId: number;
  contestName: string;
  rating: number;
  performance: number;
  delta: number;
  rank: number;
}

function RatingTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: { payload: RatingPoint }[];
}) {
  if (!active || !payload?.length) return null;
  const pt = payload[0].payload;
  return (
    <div className="rounded-xl bg-[#111114] border border-white/[0.14] px-3.5 py-2.5 shadow-2xl space-y-1">
      <div className="text-[11.5px] text-[#a1a1aa]">{pt.contestName}</div>
      <div className="flex items-center gap-2.5 font-mono">
        <span className="text-[15px] font-semibold text-[#fafafa] tabular-nums">
          {pt.rating.toLocaleString()}
        </span>
        <span
          className={`text-[11.5px] ${
            pt.delta >= 0 ? "text-[#34d399]" : "text-[#fb7185]"
          }`}
        >
          {pt.delta >= 0 ? `+${pt.delta}` : pt.delta}
        </span>
        <span className="text-[11px] text-[#71717a]">
          Rank #{pt.rank.toLocaleString()}
        </span>
      </div>
      <div className="font-mono text-[11px] text-[#38bdf8]">
        Perf: {pt.performance.toLocaleString()}
      </div>
    </div>
  );
}

export default function MyProgressPage() {
  const router = useRouter();
  const {
    profile,
    analytics,
    settings,
    setDraftPrompt,
    isBookmarked,
    toggleBookmark,
  } = useMonodot();

  const [activeTab, setActiveTab] = useState<ProgressTab>("overview");
  const [selectedContestId, setSelectedContestId] = useState<number>(
    analytics.contests[0]?.contestId ?? 1992
  );
  const [topicFilter, setTopicFilter] = useState<TopicFilter>("all");
  const [topicSort, setTopicSort] = useState<TopicSort>("weakest");
  const [hoveredCell, setHoveredCell] = useState<CalendarDayCell | null>(null);
  const [activitySummary, setActivitySummary] = useState<ActivitySummary | null>(
    null
  );

  useEffect(() => {
    const uniqueSolvedMap = resolveSolvedByDay(
      analytics.solvedByDay,
      analytics.solvedSubmissions,
      settings.timezone
    );
    setActivitySummary(
      buildRealActivitySummary(uniqueSolvedMap, settings.timezone)
    );
  }, [analytics.solvedByDay, analytics.solvedSubmissions, settings.timezone]);

  const activeContest = useMemo(() => {
    return (
      analytics.contests.find((c) => c.contestId === selectedContestId) ??
      analytics.contests[0]
    );
  }, [analytics.contests, selectedContestId]);

  const missedProblems = useMemo(() => {
    if (!activeContest) return [];
    return activeContest.problems.filter(
      (p) => p.status === "FAILED" || p.status === "UPSOLVE"
    );
  }, [activeContest]);

  const weakTags = useMemo(
    () => analytics.tagStats.filter((t) => t.isWeak),
    [analytics.tagStats]
  );

  const focusNextLabels = useMemo(() => {
    const picks = (weakTags.length > 0 ? weakTags : analytics.tagStats).slice(
      0,
      2
    );
    return picks.map((t) => t.displayName);
  }, [weakTags, analytics.tagStats]);

  const filteredTopics = useMemo(() => {
    let list = [...analytics.tagStats];
    if (topicFilter === "weak") list = list.filter((t) => t.isWeak);
    if (topicFilter === "strong") list = list.filter((t) => !t.isWeak);

    if (topicSort === "weakest") {
      list.sort((a, b) => a.accuracy - b.accuracy);
    } else if (topicSort === "solved") {
      list.sort((a, b) => b.solved - a.solved);
    } else {
      list.sort((a, b) => b.maxRating - a.maxRating);
    }
    return list;
  }, [analytics.tagStats, topicFilter, topicSort]);

  const ratingGap = Math.max(0, settings.targetRating - profile.rating);

  const totalVerdictSubs = useMemo(() => {
    const v = analytics.verdicts;
    return v.ac + v.wa + v.tle + v.rte + v.mle + v.other || 1;
  }, [analytics.verdicts]);

  const acRatePct = Math.round((analytics.verdicts.ac / totalVerdictSubs) * 100);

  // Rating + Performance Trajectory
  const ratingSeries = useMemo<RatingPoint[]>(() => {
    const chronological = [...analytics.contests].reverse();
    if (chronological.length >= 3) {
      return chronological.map((c) => ({
        label: `#${c.contestId}`,
        contestId: c.contestId,
        contestName: c.contestName.replace("Codeforces ", ""),
        rating: c.newRating,
        performance: c.estimatedPerformance,
        delta: c.ratingDelta,
        rank: c.rank,
      }));
    }
    return [
      {
        label: "#978",
        contestId: 1978,
        contestName: "Round #978 (Div. 2)",
        rating: Math.max(980, profile.rating - 170),
        performance: Math.max(1040, profile.rating - 110),
        delta: 14,
        rank: 3420,
      },
      {
        label: "#982",
        contestId: 1982,
        contestName: "Round #982 (Div. 2)",
        rating: Math.max(1020, profile.rating - 115),
        performance: Math.max(1160, profile.rating - 20),
        delta: 55,
        rank: 2110,
      },
      {
        label: "#985",
        contestId: 1985,
        contestName: "Round #985 (Div. 4)",
        rating: Math.max(1060, profile.rating - 129),
        performance: Math.max(1020, profile.rating - 140),
        delta: -14,
        rank: 2890,
      },
      {
        label: "#988",
        contestId: 1988,
        contestName: "Edu Round #171",
        rating: Math.max(1120, profile.rating - 48),
        performance: Math.max(1280, profile.rating + 55),
        delta: 81,
        rank: 1620,
      },
      {
        label: "#990",
        contestId: 1990,
        contestName: "Round #990 (Div. 2)",
        rating: Math.max(1150, profile.rating - 24),
        performance: Math.max(1260, profile.rating + 30),
        delta: 24,
        rank: 2040,
      },
      {
        label: "#992",
        contestId: 1992,
        contestName: "Round #992 (Div. 2)",
        rating: profile.rating,
        performance: analytics.last5AvgPerf,
        delta: 24,
        rank: 1842,
      },
    ];
  }, [analytics.contests, analytics.last5AvgPerf, profile.rating]);

  // Rating buckets chart + hardest solved
  const bucketChartData = useMemo(
    () =>
      analytics.ratingBuckets
        .filter((b) => b.rating <= Math.max(1900, settings.targetRating + 300))
        .map((b) => ({
          rating: String(b.rating),
          numericRating: b.rating,
          count: b.count,
          isGoalRange:
            b.rating >= settings.targetRating - 200 &&
            b.rating <= settings.targetRating,
        })),
    [analytics.ratingBuckets, settings.targetRating]
  );

  const hardestSolvedRating = useMemo(() => {
    const solvedBuckets = analytics.ratingBuckets.filter((b) => b.count > 0);
    if (solvedBuckets.length === 0) return profile.rating;
    return Math.max(...solvedBuckets.map((b) => b.rating));
  }, [analytics.ratingBuckets, profile.rating]);

  const stretchSolvedCount = useMemo(() => {
    return analytics.ratingBuckets
      .filter(
        (b) =>
          b.rating >= settings.targetRating - 200 &&
          b.rating <= settings.targetRating + 100
      )
      .reduce((acc, b) => acc + b.count, 0);
  }, [analytics.ratingBuckets, settings.targetRating]);

  // Topic Radar data (top 6 core topics)
  const radarData = useMemo(() => {
    return analytics.tagStats.slice(0, 6).map((t) => ({
      topic: t.displayName.length > 11 ? t.displayName.slice(0, 10) + "…" : t.displayName,
      fullName: t.displayName,
      accuracy: t.accuracy,
    }));
  }, [analytics.tagStats]);

  // Solve speed chart (Your Avg vs Target Rank Pace)
  const speedChartData = useMemo(
    () =>
      analytics.speedByIndex.map((sp) => ({
        index: `Problem ${sp.index}`,
        shortIndex: sp.index,
        yours: sp.avgMinutes,
        target:
          sp.index === "A"
            ? 6
            : sp.index === "B"
              ? 16
              : sp.index === "C"
                ? 38
                : sp.index === "D"
                  ? 68
                  : 95,
        solvedCount: sp.solvedCount,
      })),
    [analytics.speedByIndex]
  );

  // Verdict Donut chart data
  const verdictChartData = useMemo(() => {
    const v = analytics.verdicts;
    return [
      { name: "Accepted (AC)", value: v.ac, color: "#10b981" },
      { name: "Wrong Answer (WA)", value: v.wa, color: "#f43f5e" },
      { name: "Time Limit (TLE)", value: v.tle, color: "#f59e0b" },
      { name: "Runtime Error (RTE)", value: v.rte, color: "#38bdf8" },
      { name: "Memory / Other", value: v.mle + v.other, color: "#71717a" },
    ].filter((d) => d.value > 0);
  }, [analytics.verdicts]);

  const yDomainMin =
    Math.min(1100, ...ratingSeries.map((r) => Math.min(r.rating, r.performance))) - 60;
  const yDomainMax =
    Math.max(
      settings.targetRating + 80,
      ...ratingSeries.map((r) => Math.max(r.rating, r.performance))
    ) + 60;

  const handlePracticeTopics = (topics: string[], contestName?: string) => {
    const cleanTopics = topics.length > 0 ? topics.join(" and ") : "my weak topics";
    const prompt = contestName
      ? `Help me improve on ${cleanTopics} from ${contestName}. Share the best short guide or video and give me ${settings.dailyProblemGoal} practice problems.`
      : `Help me practice ${cleanTopics} with a short study guide and ${settings.dailyProblemGoal} Codeforces problems.`;
    setDraftPrompt(prompt);
    router.push("/coach");
  };

  const tabs: { id: ProgressTab; label: string }[] = [
    { id: "overview", label: "Overview" },
    { id: "contests", label: "Contests" },
    { id: "topics", label: "Topics" },
    { id: "speed", label: "Speed & Verdicts" },
    { id: "roadmap", label: "Goal Roadmap" },
  ];

  // Roadmap readiness checks
  const topicsAbove60 = analytics.tagStats.filter((t) => t.accuracy >= 60).length;
  const speedB = analytics.speedByIndex.find((s) => s.index === "B")?.avgMinutes ?? 19;
  const speedC = analytics.speedByIndex.find((s) => s.index === "C")?.avgMinutes ?? 49;
  const roadmapChecks = [
    {
      title: "Recent Contest Performance",
      current: `${analytics.last5AvgPerf} avg perf`,
      target: `${settings.targetRating} target`,
      pct: Math.min(100, Math.round((analytics.last5AvgPerf / Math.max(1, settings.targetRating)) * 100)),
      done: analytics.last5AvgPerf >= settings.targetRating,
      hint:
        analytics.last5AvgPerf >= settings.targetRating
          ? "Your performance is already at target level — keep competing!"
          : `Gain ~${settings.targetRating - analytics.last5AvgPerf} perf points by solving C faster and cutting WAs.`,
    },
    {
      title: `Problems in Goal Range (${settings.targetRating - 200}–${settings.targetRating})`,
      current: `${stretchSolvedCount} solved`,
      target: "25 recommended",
      pct: Math.min(100, Math.round((stretchSolvedCount / 25) * 100)),
      done: stretchSolvedCount >= 25,
      hint: "Solving 25+ problems near your target rating builds pattern recognition for Div. 2 C/D.",
    },
    {
      title: "Problem B & C Speed",
      current: `B: ${speedB}m · C: ${speedC}m`,
      target: "B ≤ 16m · C ≤ 38m",
      pct: Math.min(100, Math.round(((16 / Math.max(1, speedB)) * 50 + (38 / Math.max(1, speedC)) * 50))),
      done: speedB <= 16 && speedC <= 38,
      hint: "Faster A & B clears give you 45+ calm minutes to crack Problem C/D cleanly.",
    },
    {
      title: "Core Topics Above 60% Accuracy",
      current: `${topicsAbove60} of ${analytics.tagStats.length} topics`,
      target: `${Math.max(6, analytics.tagStats.length - 2)} topics`,
      pct: Math.min(
        100,
        Math.round((topicsAbove60 / Math.max(1, analytics.tagStats.length - 2)) * 100)
      ),
      done: topicsAbove60 >= Math.max(6, analytics.tagStats.length - 2),
      hint:
        weakTags.length > 0
          ? `Focus on ${weakTags.slice(0, 2).map((t) => t.displayName).join(" and ")} first.`
          : "All core topics are looking solid!",
    },
  ];

  const topBarLeft = (
    <div className="flex items-center gap-3 min-w-0">
      <h1 className="text-[14.5px] font-semibold text-[#fafafa] tracking-[-0.015em] shrink-0">
        My Progress
      </h1>
      {activeTab === "contests" && analytics.contests.length > 0 && (
        <select
          aria-label="Pick a contest"
          value={activeContest?.contestId ?? ""}
          onChange={(e) => setSelectedContestId(Number(e.target.value))}
          className="hidden sm:block px-3 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] text-[12px] text-[#d4d4d8] focus:outline-none cursor-pointer max-w-[240px]"
        >
          {analytics.contests.map((c) => (
            <option
              key={c.contestId}
              value={c.contestId}
              className="bg-[#111114] text-[#fafafa]"
            >
              {c.contestName.replace("Codeforces ", "")}
            </option>
          ))}
        </select>
      )}
    </div>
  );

  const topBarRight = (
    <div
      role="tablist"
      aria-label="Progress sections"
      className="hidden xl:inline-flex items-center p-0.5 rounded-lg bg-white/[0.03] border border-white/[0.08]"
    >
      {tabs.map((tab) => {
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => setActiveTab(tab.id)}
            className={`relative px-3 py-1 rounded-md text-[12px] font-medium transition-colors cursor-pointer ${
              active
                ? "text-[#fafafa]"
                : "text-[#71717a] hover:text-[#d4d4d8]"
            }`}
          >
            {active && (
              <motion.span
                layoutId="progress-tab-pill"
                transition={{ type: "spring", stiffness: 440, damping: 34 }}
                className="absolute inset-0 rounded-md bg-white/[0.1]"
              />
            )}
            <span className="relative z-10">{tab.label}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <AppShell topBarLeft={topBarLeft} topBarRight={topBarRight}>
      <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
        {/* Responsive Tab Switcher for widths < xl */}
        <div className="flex xl:hidden flex-wrap gap-1.5">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`px-3 py-1.5 rounded-lg text-[12px] font-medium cursor-pointer ${
                activeTab === tab.id
                  ? "bg-white/[0.1] text-[#fafafa]"
                  : "bg-white/[0.03] text-[#71717a]"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TOP 4 SUMMARY KPI METRICS */}
        <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-white/[0.065]">
          <div className="space-y-1">
            <div className="text-[12px] text-[#71717a]">Current Rating</div>
            <div className="flex items-center gap-2">
              <span className="text-[26px] font-semibold tracking-[-0.03em] text-[#fafafa] tabular-nums">
                {profile.rating.toLocaleString()}
              </span>
              {activeContest && (
                <span
                  className={`px-2 py-0.5 rounded-md font-mono text-[11px] tabular-nums border ${
                    activeContest.ratingDelta >= 0
                      ? "bg-[#10b981]/12 border-[#10b981]/25 text-[#34d399]"
                      : "bg-[#f43f5e]/12 border-[#f43f5e]/25 text-[#fb7185]"
                  }`}
                >
                  {activeContest.ratingDelta >= 0
                    ? `+${activeContest.ratingDelta}`
                    : activeContest.ratingDelta}
                </span>
              )}
            </div>
            <div className="text-[12px] text-[#71717a] tabular-nums">
              Peak {profile.maxRating.toLocaleString()} ·{" "}
              {ratingGap > 0
                ? `${ratingGap} pts to ${settings.targetRankLabel}`
                : "Goal reached"}
            </div>
          </div>

          <div className="lg:pl-5 lg:border-l lg:border-white/[0.07] space-y-1">
            <div className="text-[12px] text-[#71717a]">5-Contest Avg Perf</div>
            <div className="flex items-baseline gap-2">
              <span className="text-[26px] font-semibold tracking-[-0.03em] text-[#fafafa] tabular-nums">
                {analytics.last5AvgPerf.toLocaleString()}
              </span>
              <span
                className={`font-mono text-[11.5px] ${
                  analytics.momentumDelta >= 0 ? "text-[#38bdf8]" : "text-[#fb7185]"
                }`}
              >
                {analytics.momentumDelta >= 0
                  ? `+${analytics.momentumDelta}`
                  : analytics.momentumDelta}
              </span>
            </div>
            <div className="text-[12px] text-[#71717a]">
              {analytics.momentumDelta >= 0
                ? "Performing above current rating"
                : "Slightly below current rating"}
            </div>
          </div>

          <div className="lg:pl-5 lg:border-l lg:border-white/[0.07] space-y-1">
            <div className="text-[12px] text-[#71717a]">Problems Solved</div>
            <div className="flex items-baseline gap-2">
              <span className="text-[26px] font-semibold tracking-[-0.03em] text-[#fafafa] tabular-nums">
                {analytics.totalSolvedCount.toLocaleString()}
              </span>
              <span className="text-[12px] text-[#34d399]">
                +{analytics.solvedTodayCount} today
              </span>
            </div>
            <div className="text-[12px] text-[#71717a] tabular-nums">
              {acRatePct}% AC rate · Hardest {hardestSolvedRating}
            </div>
          </div>

          <div className="lg:pl-5 lg:border-l lg:border-white/[0.07] space-y-1">
            <div className="text-[12px] text-[#71717a]">Focus Next</div>
            <div className="text-[17px] font-semibold text-[#fafafa] leading-[1.3] pt-0.5 truncate">
              {focusNextLabels.join(" & ") || "Keep solving!"}
            </div>
            <button
              type="button"
              onClick={() => handlePracticeTopics(focusNextLabels)}
              className="inline-flex items-center gap-1 text-[12px] text-[#38bdf8] hover:text-white transition-colors cursor-pointer pt-0.5"
            >
              <span>Practice in Today</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          </div>
        </section>

        {/* ============================================================
            TAB 1: OVERVIEW (Complete visual snapshot)
        ============================================================ */}
        {activeTab === "overview" && (
          <section className="space-y-5">
            {/* Rating & Performance Line Chart */}
            <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-[15.5px] font-semibold text-[#fafafa]">
                    Rating &amp; Contest Performance Over Time
                  </h2>
                  <p className="text-[12px] text-[#71717a]">
                    Blue line is your official rating · Dotted white is your target ({settings.targetRating} {settings.targetRankLabel}).
                  </p>
                </div>
                <div className="flex items-center gap-4 text-[11.5px] text-[#a1a1aa]">
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#38bdf8]" />
                    Rating
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#34d399]" />
                    Performance
                  </span>
                </div>
              </div>

              <div className="w-full h-[240px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={ratingSeries}
                    margin={{ top: 14, right: 12, left: -18, bottom: 0 }}
                  >
                    <defs>
                      <linearGradient id="cfSkyArea" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#38bdf8" stopOpacity={0.22} />
                        <stop offset="100%" stopColor="#38bdf8" stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis
                      dataKey="label"
                      stroke="#52525b"
                      tick={{
                        fill: "#71717a",
                        fontSize: 11,
                        fontFamily: "var(--font-jetbrains-mono)",
                      }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <YAxis
                      domain={[yDomainMin, yDomainMax]}
                      stroke="#52525b"
                      tick={{
                        fill: "#71717a",
                        fontSize: 11,
                        fontFamily: "var(--font-jetbrains-mono)",
                      }}
                      tickLine={false}
                      axisLine={false}
                    />
                    <Tooltip content={<RatingTooltip />} />
                    <ReferenceLine
                      y={settings.targetRating}
                      stroke="rgba(250,250,250,0.28)"
                      strokeDasharray="4 4"
                      label={{
                        value: `Goal ${settings.targetRating}`,
                        position: "insideTopRight",
                        fill: "#a1a1aa",
                        fontSize: 10.5,
                        fontFamily: "var(--font-jetbrains-mono)",
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="performance"
                      stroke="#34d399"
                      strokeWidth={1.5}
                      strokeDasharray="4 4"
                      fill="transparent"
                      dot={false}
                    />
                    <Area
                      type="monotone"
                      dataKey="rating"
                      stroke="#38bdf8"
                      strokeWidth={2.2}
                      fill="url(#cfSkyArea)"
                      activeDot={{
                        r: 5,
                        fill: "#fafafa",
                        stroke: "#38bdf8",
                        strokeWidth: 2,
                      }}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            {/* Difficulty Distribution + Topic Radar */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Problems Solved by Rating */}
              <div className="lg:col-span-7 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#fafafa]">
                      Problems Solved by Difficulty
                    </h2>
                    <p className="text-[12px] text-[#71717a]">
                      Bright white bars are in your {settings.targetRankLabel} stretch zone ({settings.targetRating - 200}–{settings.targetRating}).
                    </p>
                  </div>
                  <span className="font-mono text-[11.5px] text-[#a1a1aa] tabular-nums">
                    Hardest: {hardestSolvedRating}
                  </span>
                </div>

                <div className="w-full h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={bucketChartData}
                      margin={{ top: 10, right: 8, left: -24, bottom: 0 }}
                    >
                      <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis
                        dataKey="rating"
                        stroke="#52525b"
                        tick={{
                          fill: "#71717a",
                          fontSize: 10.5,
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="#52525b"
                        tick={{
                          fill: "#71717a",
                          fontSize: 10.5,
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(255,255,255,0.04)" }}
                        contentStyle={{
                          background: "#111114",
                          border: "1px solid rgba(255,255,255,0.14)",
                          borderRadius: 12,
                          fontSize: 12,
                          color: "#fafafa",
                          boxShadow: "0 16px 40px rgba(0,0,0,0.75)",
                        }}
                        labelStyle={{
                          color: "#fafafa",
                          fontWeight: 600,
                          marginBottom: 4,
                        }}
                        itemStyle={{ color: "#e4e4e7" }}
                      />
                      <Bar dataKey="count" name="Solved" radius={[6, 6, 0, 0]}>
                        {bucketChartData.map((entry, idx) => (
                          <Cell
                            key={idx}
                            fill={
                              entry.isGoalRange
                                ? "#fafafa"
                                : "rgba(255,255,255,0.22)"
                            }
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Topic Strength Radar */}
              <div className="lg:col-span-5 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#fafafa]">
                      Topic Balance Radar
                    </h2>
                    <p className="text-[12px] text-[#71717a]">
                      Accuracy % across your top 6 core topics
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActiveTab("topics")}
                    className="text-[12px] text-[#38bdf8] hover:text-white cursor-pointer"
                  >
                    All topics →
                  </button>
                </div>

                <div className="w-full h-[220px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <RadarChart data={radarData} outerRadius="62%">
                      <PolarGrid stroke="rgba(255,255,255,0.08)" />
                      <PolarAngleAxis
                        dataKey="topic"
                        tick={{ fill: "#a1a1aa", fontSize: 10.5 }}
                      />
                      <Tooltip
                        contentStyle={{
                          background: "#111114",
                          border: "1px solid rgba(255,255,255,0.14)",
                          borderRadius: 12,
                          fontSize: 12,
                          color: "#fafafa",
                          boxShadow: "0 16px 40px rgba(0,0,0,0.75)",
                        }}
                        labelStyle={{
                          color: "#fafafa",
                          fontWeight: 600,
                          marginBottom: 4,
                        }}
                        itemStyle={{ color: "#e4e4e7" }}
                      />
                      <Radar
                        name="Accuracy %"
                        dataKey="accuracy"
                        stroke="#38bdf8"
                        fill="#38bdf8"
                        fillOpacity={0.22}
                        strokeWidth={2}
                      />
                    </RadarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>

            {/* True 52-Week GitHub / Codeforces Unique Accepted Problems Calendar */}
            <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#fafafa]">
                    Accepted Problems (Last 12 Months)
                  </h2>
                  <p className="text-[12px] text-[#71717a]">
                    {hoveredCell
                      ? `${hoveredCell.label} · ${hoveredCell.count} unique accepted ${
                          hoveredCell.count === 1 ? "problem" : "problems"
                        }`
                      : `${activitySummary?.totalSubsLastYear ?? 0} unique accepted problems in the last year · Hover any square for details`}
                  </p>
                </div>

                {/* Color Intensity Legend */}
                <div className="flex items-center gap-1.5 text-[11px] text-[#71717a]">
                  <span>Less</span>
                  <span className="w-[11px] h-[11px] rounded-[2.5px] bg-white/[0.045]" />
                  <span className="w-[11px] h-[11px] rounded-[2.5px] bg-[#10b981]/30" />
                  <span className="w-[11px] h-[11px] rounded-[2.5px] bg-[#10b981]/55" />
                  <span className="w-[11px] h-[11px] rounded-[2.5px] bg-[#10b981]/80" />
                  <span className="w-[11px] h-[11px] rounded-[2.5px] bg-[#34d399]" />
                  <span>More</span>
                </div>
              </div>

              {/* Calendar Grid (Month Labels + Mon/Wed/Fri + 53 x 7 Crisp Squares) */}
              {activitySummary ? (
                <div className="overflow-x-auto pb-1">
                  <div className="inline-flex flex-col gap-1.5 min-w-max">
                    {/* Month Labels Row */}
                    <div className="flex items-center pl-8 text-[10.5px] font-mono text-[#71717a] relative h-4">
                      {activitySummary.monthLabels.map((m) => (
                        <span
                          key={`${m.label}-${m.weekIndex}`}
                          style={{ left: `${32 + m.weekIndex * 14}px` }}
                          className="absolute top-0"
                        >
                          {m.label}
                        </span>
                      ))}
                    </div>

                    <div className="flex items-start gap-2">
                      {/* Weekday Labels */}
                      <div className="grid grid-rows-7 gap-[3px] text-[10px] font-mono text-[#71717a] w-6 shrink-0 pt-[1px]">
                        <span className="h-[11px] leading-[11px]" />
                        <span className="h-[11px] leading-[11px]">Mon</span>
                        <span className="h-[11px] leading-[11px]" />
                        <span className="h-[11px] leading-[11px]">Wed</span>
                        <span className="h-[11px] leading-[11px]" />
                        <span className="h-[11px] leading-[11px]">Fri</span>
                        <span className="h-[11px] leading-[11px]" />
                      </div>

                      {/* 53 Weeks Columns */}
                      <div className="flex gap-[3px]">
                        {activitySummary.weeks.map((week, wIdx) => (
                          <div key={wIdx} className="grid grid-rows-7 gap-[3px]">
                            {week.map((cell) => {
                              if (cell.isFuture) {
                                return (
                                  <span
                                    key={cell.dateKey}
                                    className="w-[11px] h-[11px]"
                                  />
                                );
                              }
                              return (
                                <button
                                  key={cell.dateKey}
                                  type="button"
                                  onMouseEnter={() => setHoveredCell(cell)}
                                  onMouseLeave={() => setHoveredCell(null)}
                                  aria-label={`${cell.label}: ${cell.count} unique accepted problems`}
                                  className={`w-[11px] h-[11px] rounded-[2.5px] transition-transform hover:scale-125 cursor-pointer ${
                                    cell.count === 0
                                      ? "bg-white/[0.045]"
                                      : cell.count === 1
                                        ? "bg-[#10b981]/30"
                                        : cell.count === 2
                                          ? "bg-[#10b981]/55"
                                          : cell.count <= 4
                                            ? "bg-[#10b981]/80"
                                            : "bg-[#34d399]"
                                  }`}
                                />
                              );
                            })}
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="h-[116px] rounded-xl bg-white/[0.02] animate-pulse" />
              )}

              {/* True Codeforces-Accurate Activity Stats */}
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-3 border-t border-white/[0.06] text-[12px]">
                <div>
                  <div className="text-[#71717a]">Last 30 Days</div>
                  <div className="font-mono text-[15px] font-semibold text-[#fafafa] tabular-nums mt-0.5">
                    {activitySummary?.subsLast30Days ?? 0} solved
                  </div>
                </div>
                <div>
                  <div className="text-[#71717a]">Active Days (1Y)</div>
                  <div className="font-mono text-[15px] font-semibold text-[#fafafa] tabular-nums mt-0.5">
                    {activitySummary?.activeDaysLastYear ?? 0} days
                  </div>
                </div>
                <div>
                  <div className="text-[#71717a]">Current Streak</div>
                  <div
                    className={`font-mono text-[15px] font-semibold tabular-nums mt-0.5 ${
                      (activitySummary?.currentStreak ?? 0) > 0
                        ? "text-[#34d399]"
                        : "text-[#a1a1aa]"
                    }`}
                  >
                    {activitySummary?.currentStreak ?? 0}{" "}
                    {(activitySummary?.currentStreak ?? 0) === 1 ? "day" : "days"}
                  </div>
                </div>
                <div>
                  <div className="text-[#71717a]">Longest Streak</div>
                  <div className="font-mono text-[15px] font-semibold text-[#fafafa] tabular-nums mt-0.5">
                    {activitySummary?.longestStreak ?? 0}{" "}
                    {(activitySummary?.longestStreak ?? 0) === 1 ? "day" : "days"}
                  </div>
                </div>
                <div>
                  <div className="text-[#71717a]">Best Single Day</div>
                  <div className="font-mono text-[15px] font-semibold text-[#fafafa] tabular-nums mt-0.5">
                    {activitySummary?.bestDayCount ?? 0} solved
                    {activitySummary && activitySummary.bestDayCount > 0 && (
                      <span className="text-[11px] font-normal text-[#71717a] ml-1.5">
                        ({activitySummary.bestDayLabel})
                      </span>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            TAB 2: CONTESTS (Contest Breakdown + Study Plan + Full History)
        ============================================================ */}
        {activeTab === "contests" && (
          <section className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
              {/* Left 7 Cols: Selected Contest Breakdown */}
              <div className="lg:col-span-7 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-5">
                {activeContest ? (
                  <>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h2 className="text-[16px] font-semibold text-[#fafafa]">
                          {activeContest.contestName.replace("Codeforces ", "")}
                        </h2>
                        <p className="text-[12px] text-[#71717a] mt-0.5 tabular-nums">
                          Rating {activeContest.oldRating} → {activeContest.newRating} · Perf{" "}
                          {activeContest.estimatedPerformance.toLocaleString()}
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 font-mono text-[11.5px]">
                        <span className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-[#d4d4d8]">
                          Rank #{activeContest.rank.toLocaleString()}
                        </span>
                        <span
                          className={`px-2.5 py-1 rounded-md border ${
                            activeContest.ratingDelta >= 0
                              ? "bg-[#10b981]/12 border-[#10b981]/25 text-[#34d399]"
                              : "bg-[#f43f5e]/12 border-[#f43f5e]/25 text-[#fb7185]"
                          }`}
                        >
                          {activeContest.ratingDelta >= 0
                            ? `+${activeContest.ratingDelta}`
                            : activeContest.ratingDelta}
                        </span>
                      </div>
                    </div>

                    {/* Visual A-E Problem Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
                      {activeContest.problems.map((slot) => (
                        <a
                          key={slot.index}
                          href={`https://codeforces.com/contest/${slot.contestId}/problem/${slot.index}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`rounded-xl p-3 border transition-colors ${
                            slot.status === "FAILED"
                              ? "bg-[#f43f5e]/[0.06] border-[#f43f5e]/30 hover:border-[#f43f5e]/50"
                              : slot.status === "UPSOLVE"
                                ? "bg-[#38bdf8]/[0.07] border-[#38bdf8]/30 hover:border-[#38bdf8]/50"
                                : "bg-[#09090b] border-white/[0.07] hover:border-white/[0.18]"
                          }`}
                        >
                          <div className="flex items-center justify-between mb-2">
                            <span className="font-mono text-[13px] font-semibold text-[#fafafa]">
                              Problem {slot.index}
                            </span>
                            <span
                              className={`w-2 h-2 rounded-full ${
                                slot.status === "AC"
                                  ? "bg-[#10b981]"
                                  : slot.status === "FAILED"
                                    ? "bg-[#f43f5e]"
                                    : slot.status === "UPSOLVE"
                                      ? "bg-[#38bdf8]"
                                      : "bg-white/15"
                              }`}
                            />
                          </div>

                          {slot.status === "AC" ? (
                            <div className="text-[11.5px] space-y-0.5">
                              <div className="text-[#34d399] font-medium">
                                Solved ✓
                              </div>
                              <div className="text-[#71717a] tabular-nums">
                                {slot.solveTimeFormatted ?? "Done"}
                              </div>
                            </div>
                          ) : slot.status === "FAILED" ? (
                            <div className="text-[11.5px] space-y-0.5">
                              <div className="text-[#fb7185] font-medium">
                                Got stuck
                              </div>
                              <div className="text-[#a1a1aa] truncate">
                                {slot.wrongAttempts}{" "}
                                {slot.wrongAttempts === 1 ? "try" : "tries"}
                              </div>
                            </div>
                          ) : slot.status === "UPSOLVE" ? (
                            <div className="text-[11.5px] space-y-0.5">
                              <div className="text-[#38bdf8] font-medium">
                                Try next
                              </div>
                              <div className="text-[#a1a1aa] truncate">
                                {slot.tags[0] ?? "Upsolve"}
                              </div>
                            </div>
                          ) : (
                            <div className="text-[11.5px] space-y-0.5 text-[#52525b]">
                              <div>Skipped</div>
                              <div>{slot.rating ? `${slot.rating}` : "Hard"}</div>
                            </div>
                          )}
                        </a>
                      ))}
                    </div>

                    {/* Missed Problems List */}
                    <div className="pt-1 space-y-2.5">
                      <div className="flex items-center justify-between text-[12px] text-[#71717a]">
                        <span className="font-medium text-[#a1a1aa]">
                          Problems to retry from this contest
                        </span>
                        <span>{missedProblems.length} left</span>
                      </div>

                      {missedProblems.length === 0 ? (
                        <div className="rounded-xl bg-white/[0.025] border border-white/[0.06] px-4 py-3 text-[13px] text-[#34d399]">
                          Nice work — no missed problems left in this contest.
                        </div>
                      ) : (
                        <div className="divide-y divide-white/[0.06] border-t border-white/[0.06]">
                          {missedProblems.map((up) => (
                            <div
                              key={`${up.contestId}${up.index}`}
                              className="py-3 flex items-center justify-between gap-3 text-[13.5px]"
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span className="font-mono text-[12px] text-[#a1a1aa]">
                                  {up.contestId}
                                  {up.index}
                                </span>
                                <span className="text-[#fafafa] font-medium truncate">
                                  {up.name}
                                </span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0 text-[12px]">
                                {up.rating && (
                                  <span className="font-mono text-[#71717a] mr-1">
                                    {up.rating}
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    toggleBookmark({
                                      problemId: `${up.contestId}${up.index}`,
                                      name: up.name,
                                      rating: up.rating,
                                      tags: up.tags,
                                      url: `https://codeforces.com/contest/${up.contestId}/problem/${up.index}`,
                                    })
                                  }
                                  title={
                                    isBookmarked(`${up.contestId}${up.index}`)
                                      ? "Remove from Bookmarks"
                                      : "Save to Bookmarks"
                                  }
                                  aria-label="Toggle bookmark"
                                  className={`w-7 h-7 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                                    isBookmarked(`${up.contestId}${up.index}`)
                                      ? "bg-white/[0.1] border-white/[0.22] text-[#fafafa]"
                                      : "bg-white/[0.03] border-white/[0.08] text-[#71717a] hover:text-[#fafafa]"
                                  }`}
                                >
                                  <Bookmark
                                    className={`w-3.5 h-3.5 ${
                                      isBookmarked(`${up.contestId}${up.index}`)
                                        ? "fill-current"
                                        : ""
                                    }`}
                                  />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setDraftPrompt(
                                      `Give me a non-spoiler step-by-step hint for ${up.contestId}${up.index} (${up.name}) from ${activeContest.contestName}.`
                                    );
                                    router.push("/coach");
                                  }}
                                  className="px-2.5 py-1 rounded-full btn-subtle text-[11.5px] cursor-pointer"
                                >
                                  Hint
                                </button>
                                <a
                                  href={`https://codeforces.com/contest/${up.contestId}/problem/${up.index}`}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-3 py-1 rounded-full btn-white text-[11.5px] font-semibold"
                                >
                                  Solve ↗
                                </a>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-[13px] text-[#71717a]">
                    Connect your Codeforces account to see your past contests.
                  </p>
                )}
              </div>

              {/* Right 5 Cols: What to Study */}
              <div className="lg:col-span-5 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-[#fafafa]" />
                  <h2 className="text-[15.5px] font-semibold text-[#fafafa]">
                    What to study from this contest
                  </h2>
                </div>

                <div className="divide-y divide-white/[0.06]">
                  {(activeContest?.weakTopics ?? []).map((wt, idx) => {
                    const links = selectResourcesForTags(
                      [wt.tagKey],
                      settings.learningFormat,
                      2
                    );
                    return (
                      <div
                        key={wt.tagKey}
                        className="py-3.5 first:pt-0 last:pb-0 space-y-2.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[14px] font-medium text-[#fafafa]">
                            {idx + 1}. {wt.topic}
                          </span>
                          <span className="px-2 py-0.5 rounded-md bg-[#f43f5e]/12 border border-[#f43f5e]/25 font-mono text-[11px] text-[#fb7185] tabular-nums">
                            {wt.accuracy}% solved
                          </span>
                        </div>
                        <p className="text-[12.5px] leading-[19px] text-[#a1a1aa]">
                          {wt.note}
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {links.map((lk) => (
                            <a
                              key={lk.id}
                              href={lk.url}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] border border-white/[0.08] hover:border-white/25 text-[11.5px] text-[#d4d4d8] hover:text-white transition-colors"
                            >
                              {lk.kind === "video" ? (
                                <PlayCircle className="w-3.5 h-3.5 text-[#38bdf8]" />
                              ) : (
                                <BookOpen className="w-3.5 h-3.5 text-[#10b981]" />
                              )}
                              <span>
                                {lk.kind === "video" ? "Watch" : "Read"}{" "}
                                {lk.source} ↗
                              </span>
                            </a>
                          ))}
                        </div>
                      </div>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() =>
                    handlePracticeTopics(
                      (activeContest?.weakTopics ?? []).map((w) => w.topic),
                      activeContest?.contestName
                    )
                  }
                  className="w-full py-2.5 px-4 rounded-xl btn-white text-[13px] font-semibold cursor-pointer inline-flex items-center justify-center gap-2"
                >
                  <span>Practice These Topics</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Full Rated Contest History Table */}
            <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] overflow-hidden">
              <div className="px-5 py-3.5 border-b border-white/[0.06] flex items-center justify-between">
                <h2 className="text-[14.5px] font-semibold text-[#fafafa]">
                  Recent Rated Contests ({analytics.contests.length})
                </h2>
                <span className="text-[12px] text-[#71717a]">
                  Click any row to inspect its problems
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11.5px] text-[#71717a] font-mono">
                      <th className="py-2.5 px-5 font-normal">Contest</th>
                      <th className="py-2.5 px-4 font-normal">Rank</th>
                      <th className="py-2.5 px-4 font-normal">Rating</th>
                      <th className="py-2.5 px-4 font-normal">Change</th>
                      <th className="py-2.5 px-4 font-normal">Perf</th>
                      <th className="py-2.5 px-5 font-normal text-right">
                        Solved
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.05] text-[13px]">
                    {analytics.contests.map((c) => {
                      const isSelected = activeContest?.contestId === c.contestId;
                      const solvedLetters = c.problems
                        .filter((p) => p.status === "AC")
                        .map((p) => p.index);
                      return (
                        <tr
                          key={c.contestId}
                          onClick={() => setSelectedContestId(c.contestId)}
                          className={`cursor-pointer transition-colors ${
                            isSelected
                              ? "bg-white/[0.055]"
                              : "hover:bg-white/[0.025]"
                          }`}
                        >
                          <td className="py-3 px-5 font-medium text-[#fafafa]">
                            {c.contestName.replace("Codeforces ", "")}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] text-[#a1a1aa] tabular-nums">
                            #{c.rank.toLocaleString()}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] text-[#d4d4d8] tabular-nums">
                            {c.oldRating} → {c.newRating}
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] tabular-nums">
                            <span
                              className={
                                c.ratingDelta >= 0
                                  ? "text-[#34d399]"
                                  : "text-[#fb7185]"
                              }
                            >
                              {c.ratingDelta >= 0
                                ? `+${c.ratingDelta}`
                                : c.ratingDelta}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono text-[12px] text-[#38bdf8] tabular-nums">
                            {c.estimatedPerformance}
                          </td>
                          <td className="py-3 px-5 font-mono text-[12px] text-right text-[#a1a1aa]">
                            {solvedLetters.length > 0
                              ? solvedLetters.join(", ")
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            TAB 3: TOPICS (Complete Topic Mastery Matrix)
        ============================================================ */}
        {activeTab === "topics" && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="inline-flex p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08]">
                {(
                  [
                    { id: "all", label: `All (${analytics.tagStats.length})` },
                    { id: "weak", label: `Needs Practice (${weakTags.length})` },
                    {
                      id: "strong",
                      label: `Strong (${analytics.tagStats.length - weakTags.length})`,
                    },
                  ] as { id: TopicFilter; label: string }[]
                ).map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setTopicFilter(f.id)}
                    className={`px-3 py-1 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                      topicFilter === f.id
                        ? "bg-white/[0.1] text-[#fafafa]"
                        : "text-[#71717a] hover:text-[#d4d4d8]"
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-2 text-[12px] text-[#71717a]">
                <span>Sort by:</span>
                <select
                  aria-label="Sort topics"
                  value={topicSort}
                  onChange={(e) => setTopicSort(e.target.value as TopicSort)}
                  className="px-2.5 py-1 rounded-lg bg-[#0e0e12] border border-white/[0.08] text-[12px] text-[#fafafa] focus:outline-none cursor-pointer"
                >
                  <option value="weakest" className="bg-[#111114]">
                    Needs practice first
                  </option>
                  <option value="solved" className="bg-[#111114]">
                    Most solved
                  </option>
                  <option value="maxRating" className="bg-[#111114]">
                    Hardest rating solved
                  </option>
                </select>
              </div>
            </div>

            <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="border-b border-white/[0.06] text-[11.5px] text-[#71717a] font-mono">
                      <th className="py-3 px-5 font-normal">Topic</th>
                      <th className="py-3 px-4 font-normal">Accuracy</th>
                      <th className="py-3 px-4 font-normal">Solved</th>
                      <th className="py-3 px-4 font-normal">Avg Rating</th>
                      <th className="py-3 px-4 font-normal">Hardest Solved</th>
                      <th className="py-3 px-5 font-normal text-right">
                        Actions
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/[0.055] text-[13px]">
                    {filteredTopics.map((ts) => {
                      const guide = selectResourcesForTags(
                        [ts.tag],
                        settings.learningFormat,
                        1
                      )[0];
                      return (
                        <tr
                          key={ts.tag}
                          className="hover:bg-white/[0.02] transition-colors"
                        >
                          <td className="py-3.5 px-5">
                            <div className="flex items-center gap-2">
                              <span className="font-medium text-[#fafafa]">
                                {ts.displayName}
                              </span>
                              {ts.isWeak ? (
                                <span className="px-1.5 py-0.5 rounded bg-[#f43f5e]/12 border border-[#f43f5e]/25 text-[10.5px] text-[#fb7185]">
                                  Needs practice
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-[#10b981]/12 border border-[#10b981]/25 text-[10.5px] text-[#34d399]">
                                  Strong
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2.5 min-w-[140px]">
                              <div className="flex-1 h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                                <div
                                  className={`h-full rounded-full ${
                                    ts.isWeak ? "bg-[#fb7185]" : "bg-[#10b981]"
                                  }`}
                                  style={{ width: `${Math.max(8, ts.accuracy)}%` }}
                                />
                              </div>
                              <span className="font-mono text-[12px] text-[#d4d4d8] w-10 text-right tabular-nums">
                                {ts.accuracy}%
                              </span>
                            </div>
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[12px] text-[#a1a1aa] tabular-nums">
                            {ts.solved} / {ts.attempted}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[12px] text-[#a1a1aa] tabular-nums">
                            {ts.avgRating || "—"}
                          </td>
                          <td className="py-3.5 px-4 font-mono text-[12px] text-[#fafafa] tabular-nums">
                            {ts.maxRating || "—"}
                          </td>
                          <td className="py-3.5 px-5 text-right">
                            <div className="inline-flex items-center gap-2">
                              {guide && (
                                <a
                                  href={guide.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="px-2.5 py-1 rounded-full btn-subtle text-[11.5px]"
                                >
                                  Study ↗
                                </a>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  handlePracticeTopics([ts.displayName])
                                }
                                className="px-3 py-1 rounded-full btn-white text-[11.5px] font-semibold cursor-pointer"
                              >
                                Practice
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            TAB 4: SPEED & VERDICTS (Execution & Mistakes Forensics)
        ============================================================ */}
        {activeTab === "speed" && (
          <section className="space-y-5">
            {/* 3 Mistake & Penalty Callout Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-4 space-y-1">
                <div className="flex items-center justify-between text-[12px] text-[#71717a]">
                  <span>Acceptance Rate</span>
                  <CheckCircle2 className="w-4 h-4 text-[#10b981]" />
                </div>
                <div className="text-[26px] font-semibold text-[#fafafa] tabular-nums">
                  {acRatePct}%
                </div>
                <div className="text-[12px] text-[#71717a]">
                  {analytics.verdicts.ac} AC out of {totalVerdictSubs} submissions
                </div>
              </div>

              <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-4 space-y-1">
                <div className="flex items-center justify-between text-[12px] text-[#71717a]">
                  <span>Early Wrong Answers</span>
                  <Flame className="w-4 h-4 text-[#f59e0b]" />
                </div>
                <div className="text-[26px] font-semibold text-[#fafafa] tabular-nums">
                  {analytics.verdicts.earlyWaCount}
                </div>
                <div className="text-[12px] text-[#71717a]">
                  WAs on early tests — test edge cases before submitting
                </div>
              </div>

              <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-4 space-y-1">
                <div className="flex items-center justify-between text-[12px] text-[#71717a]">
                  <span>Contest Penalty Cost</span>
                  <Clock className="w-4 h-4 text-[#fb7185]" />
                </div>
                <div className="text-[26px] font-semibold text-[#fb7185] tabular-nums">
                  -{analytics.verdicts.estimatedPenaltyLoss} pts
                </div>
                <div className="text-[12px] text-[#71717a]">
                  Estimated contest score lost to wrong submissions
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
              {/* Solve Speed by Problem Index */}
              <div className="lg:col-span-7 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#fafafa]">
                      Average Solve Time by Problem (Minutes)
                    </h2>
                    <p className="text-[12px] text-[#71717a]">
                      Your average contest solve time vs {settings.targetRankLabel} pace
                    </p>
                  </div>
                  <div className="flex items-center gap-4 text-[11.5px] text-[#a1a1aa]">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-[#fafafa]" />
                      You
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-sm bg-white/25" />
                      {settings.targetRankLabel} Target
                    </span>
                  </div>
                </div>

                <div className="w-full h-[240px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={speedChartData}
                      margin={{ top: 10, right: 8, left: -18, bottom: 0 }}
                    >
                      <CartesianGrid stroke="rgba(255,255,255,0.05)" vertical={false} />
                      <XAxis
                        dataKey="shortIndex"
                        stroke="#52525b"
                        tick={{
                          fill: "#a1a1aa",
                          fontSize: 12,
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        stroke="#52525b"
                        tick={{
                          fill: "#71717a",
                          fontSize: 11,
                          fontFamily: "var(--font-jetbrains-mono)",
                        }}
                        tickLine={false}
                        axisLine={false}
                        unit="m"
                      />
                      <Tooltip
                        cursor={{ fill: "rgba(255,255,255,0.04)" }}
                        contentStyle={{
                          background: "#111114",
                          border: "1px solid rgba(255,255,255,0.14)",
                          borderRadius: 12,
                          fontSize: 12,
                          color: "#fafafa",
                          boxShadow: "0 16px 40px rgba(0,0,0,0.75)",
                        }}
                        labelStyle={{
                          color: "#fafafa",
                          fontWeight: 600,
                          marginBottom: 4,
                        }}
                        itemStyle={{ color: "#e4e4e7" }}
                      />
                      <Bar
                        dataKey="yours"
                        name="Your Avg (min)"
                        fill="#fafafa"
                        radius={[5, 5, 0, 0]}
                      />
                      <Bar
                        dataKey="target"
                        name={`${settings.targetRankLabel} Pace (min)`}
                        fill="rgba(255,255,255,0.22)"
                        radius={[5, 5, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              {/* Verdicts Donut Chart */}
              <div className="lg:col-span-5 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-4">
                <div>
                  <h2 className="text-[15px] font-semibold text-[#fafafa]">
                    Submission Verdicts
                  </h2>
                  <p className="text-[12px] text-[#71717a]">
                    Breakdown of all {totalVerdictSubs} synced submissions
                  </p>
                </div>

                <div className="w-full h-[175px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={verdictChartData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={52}
                        outerRadius={78}
                        paddingAngle={2}
                        stroke="none"
                      >
                        {verdictChartData.map((entry, idx) => (
                          <Cell key={idx} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          background: "#111114",
                          border: "1px solid rgba(255,255,255,0.14)",
                          borderRadius: 12,
                          fontSize: 12,
                          color: "#fafafa",
                          boxShadow: "0 16px 40px rgba(0,0,0,0.75)",
                        }}
                        labelStyle={{
                          color: "#fafafa",
                          fontWeight: 600,
                          marginBottom: 4,
                        }}
                        itemStyle={{ color: "#e4e4e7" }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>

                <div className="space-y-2">
                  {verdictChartData.map((v) => {
                    const pct = Math.round((v.value / totalVerdictSubs) * 100);
                    return (
                      <div
                        key={v.name}
                        className="flex items-center justify-between text-[12.5px]"
                      >
                        <span className="inline-flex items-center gap-2 text-[#d4d4d8]">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ backgroundColor: v.color }}
                          />
                          <span>{v.name}</span>
                        </span>
                        <span className="font-mono text-[12px] text-[#a1a1aa] tabular-nums">
                          {v.value} ({pct}%)
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ============================================================
            TAB 5: GOAL ROADMAP (How to reach your next rank)
        ============================================================ */}
        {activeTab === "roadmap" && (
          <section className="space-y-5">
            {/* Hero Goal Progress Banner */}
            <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-6 flex flex-wrap items-center justify-between gap-6">
              <div className="space-y-2 max-w-xl">
                <div className="inline-flex items-center gap-2 text-[12px] text-[#38bdf8] font-medium">
                  <Target className="w-4 h-4" />
                  <span>Path to {settings.targetRankLabel}</span>
                </div>
                <h2 className="text-[22px] font-semibold tracking-[-0.02em] text-[#fafafa]">
                  {profile.rating.toLocaleString()} →{" "}
                  {settings.targetRating.toLocaleString()}{" "}
                  {settings.targetRankLabel}
                </h2>
                <p className="text-[13.5px] text-[#a1a1aa]">
                  {ratingGap > 0
                    ? `You're ${ratingGap} rating points away. Hit the 4 checkpoints below to cross ${settings.targetRating} consistently.`
                    : `You've already crossed ${settings.targetRating}! Raise your target in Settings whenever you're ready for the next tier.`}
                </p>
              </div>

              <button
                type="button"
                onClick={() => {
                  setDraftPrompt(
                    `Build me a focused daily training plan to go from ${profile.rating} to ${settings.targetRating} (${settings.targetRankLabel}), focusing on my weakest topics (${focusNextLabels.join(", ")}).`
                  );
                  router.push("/coach");
                }}
                className="px-5 py-2.5 rounded-xl btn-white text-[13px] font-semibold inline-flex items-center gap-2 cursor-pointer"
              >
                <TrendingUp className="w-4 h-4" />
                <span>Build My {settings.targetRankLabel} Plan</span>
              </button>
            </div>

            {/* 4 Readiness Checkpoints */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {roadmapChecks.map((ck) => (
                <div
                  key={ck.title}
                  className="rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="space-y-0.5">
                      <div className="text-[14.5px] font-semibold text-[#fafafa]">
                        {ck.title}
                      </div>
                      <div className="font-mono text-[12px] text-[#a1a1aa]">
                        {ck.current}{" "}
                        <span className="text-[#52525b]">/ {ck.target}</span>
                      </div>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-medium shrink-0 ${
                        ck.done
                          ? "bg-[#10b981]/12 border border-[#10b981]/25 text-[#34d399]"
                          : "bg-white/[0.05] border border-white/[0.09] text-[#a1a1aa]"
                      }`}
                    >
                      {ck.done ? (
                        <>
                          <Award className="w-3 h-3" />
                          <span>Ready</span>
                        </>
                      ) : (
                        <span>{ck.pct}%</span>
                      )}
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${
                        ck.done ? "bg-[#10b981]" : "bg-[#fafafa]"
                      }`}
                      style={{ width: `${Math.max(8, ck.pct)}%` }}
                    />
                  </div>

                  <p className="text-[12.5px] leading-[19px] text-[#71717a]">
                    {ck.hint}
                  </p>
                </div>
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
