"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  CheckCircle2,
  Clock,
  Code2,
  Compass,
  ExternalLink,
  GitBranch,
  PlayCircle,
  Sparkles,
  Target,
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useMonodot } from "@/context/monodot-context";
import {
  CP_ROADMAP_STAGES,
  CP_ROADMAP_TOPICS,
  parseTopicRatingRange,
  RoadmapStage,
  RoadmapTopicNode,
} from "@/lib/cp-roadmap";

const ROADMAP_STORAGE_KEY = "monodot_roadmap_completed_v1";

type RoadmapTrack = "my-path" | "unrated" | "pupil" | "expert" | "master" | "all";

interface NodePos {
  id: string;
  x: number; // 0..1000
  y: number;
}

// Directed prerequisite edges across all 24 topics
const ALL_TOPIC_EDGES: [string, string][] = [
  // Stage 1 -> Stage 2
  ["setup-fast-io", "sorting-greedy"],
  ["time-complexity", "sorting-greedy"],
  ["math-basics-implementation", "strings-hashing-basics"],
  ["math-basics-implementation", "number-theory-basics"],
  ["arrays-prefix-sums", "two-pointers"],
  ["arrays-prefix-sums", "sorting-greedy"],
  // Stage 2 -> Stage 3
  ["sorting-greedy", "binary-search"],
  ["sorting-greedy", "constructive-algorithms"],
  ["strings-hashing-basics", "constructive-algorithms"],
  ["two-pointers", "binary-search"],
  ["two-pointers", "bitmasks-xor"],
  ["number-theory-basics", "bitmasks-xor"],
  ["number-theory-basics", "combinatorics-probability"],
  ["number-theory-basics", "recursion-backtracking"],
  // Stage 3 -> Stage 4
  ["binary-search", "graphs-bfs-dfs"],
  ["constructive-algorithms", "game-theory"],
  ["bitmasks-xor", "shortest-paths"],
  ["recursion-backtracking", "trees-dfs"],
  ["recursion-backtracking", "dynamic-programming"],
  ["combinatorics-probability", "dynamic-programming"],
  // Stage 4 -> Stage 5
  ["graphs-bfs-dfs", "dsu-mst"],
  ["shortest-paths", "dsu-mst"],
  ["trees-dfs", "dsu-segment-trees"],
  ["dynamic-programming", "dp-advanced"],
  ["game-theory", "dp-advanced"],
  ["graphs-bfs-dfs", "string-algorithms"],
  // Stage 5 -> Stage 6
  ["dsu-mst", "flows-advanced-graphs"],
  ["dsu-segment-trees", "lca-binary-lifting"],
  ["dp-advanced", "lca-binary-lifting"],
  ["string-algorithms", "flows-advanced-graphs"],
];

function getVisibleStagesForTrack(
  track: RoadmapTrack,
  userRating: number
): RoadmapStage[] {
  if (track === "all") return CP_ROADMAP_STAGES;
  if (track === "unrated") return CP_ROADMAP_STAGES.slice(0, 4);
  if (track === "pupil") return CP_ROADMAP_STAGES.slice(0, 4);
  if (track === "expert") return CP_ROADMAP_STAGES.slice(2, 5);
  if (track === "master") return CP_ROADMAP_STAGES.slice(3, 6);

  // "my-path": dynamically select stages around the user's real Codeforces rating
  if (userRating <= 0) return CP_ROADMAP_STAGES.slice(0, 4); // Unrated: Stages 1..4
  if (userRating < 1100) return CP_ROADMAP_STAGES.slice(0, 4); // Newbie (e.g. 850): Stages 1..4
  if (userRating < 1350) return CP_ROADMAP_STAGES.slice(1, 5); // Pupil: Stages 2..5
  if (userRating < 1650) return CP_ROADMAP_STAGES.slice(2, 6); // Specialist / 1500: Stages 3..6
  return CP_ROADMAP_STAGES.slice(3, 6); // Expert / CM+: Stages 4..6
}

export default function DynamicCPRoadmapPage() {
  const router = useRouter();
  const { profile, settings, analytics, setDraftPrompt } = useMonodot();

  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [drawerTopicId, setDrawerTopicId] = useState<string | null>(null);
  const [track, setTrack] = useState<RoadmapTrack>("my-path");

  useEffect(() => {
    try {
      const raw = localStorage.getItem(ROADMAP_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setCompletedIds(parsed);
      }
    } catch {}
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setDrawerTopicId(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const toggleCompleted = (id: string) => {
    setCompletedIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      try {
        localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  const completedSet = useMemo(() => new Set(completedIds), [completedIds]);
  const solvedProblemSet = useMemo(
    () => new Set(analytics.solvedProblemIds ?? []),
    [analytics.solvedProblemIds]
  );

  const tagStatsByKey = useMemo(() => {
    const map = new Map<
      string,
      { solved: number; accuracy: number; isWeak: boolean }
    >();
    for (const ts of analytics.tagStats ?? []) {
      map.set(ts.tag.toLowerCase(), {
        solved: ts.solved,
        accuracy: ts.accuracy,
        isWeak: ts.isWeak,
      });
    }
    return map;
  }, [analytics.tagStats]);

  const topicMap = useMemo(() => {
    const map = new Map<string, RoadmapTopicNode>();
    for (const t of CP_ROADMAP_TOPICS) map.set(t.id, t);
    return map;
  }, []);

  // Effective rating used for highlighting focus nodes (either user's real rating or selected preview track)
  const effectiveRating = useMemo(() => {
    if (track === "unrated") return 0;
    if (track === "pupil") return 950;
    if (track === "expert") return 1450;
    if (track === "master") return 1750;
    return profile.rating || 0;
  }, [track, profile.rating]);

  const visibleStages = useMemo(
    () => getVisibleStagesForTrack(track, profile.rating || 0),
    [track, profile.rating]
  );

  // Dynamically compute DAG row positions & canvas height for visible stages
  const { flowNodes, posMap, tierBands, canvasHeight, visibleEdges } =
    useMemo(() => {
      const ROW_GAP = 148;
      const TOP_PAD = 76;
      const nodes: NodePos[] = [];
      const bands: {
        id: number;
        y: number;
        label: string;
        rank: string;
        isCurrentBand: boolean;
      }[] = [];

      visibleStages.forEach((stage, stageIdx) => {
        const y = TOP_PAD + stageIdx * ROW_GAP;
        const count = stage.topicIds.length;
        // Reserve 0..115 on the 1120px canvas strictly for left-edge tier labels so cards never overlap them
        const leftBound =
          count >= 5 ? 205 : count === 4 ? 245 : count === 3 ? 315 : 435;
        const rightBound =
          count >= 5 ? 1025 : count === 4 ? 985 : count === 3 ? 915 : 795;

        stage.topicIds.forEach((tid, idx) => {
          const x =
            count === 1
              ? 615
              : Math.round(
                  leftBound + (idx * (rightBound - leftBound)) / (count - 1)
                );
          nodes.push({ id: tid, x, y });
        });

        const isCurrentBand =
          effectiveRating === 0
            ? stage.id === 1
            : effectiveRating >= stage.minRating - 100 &&
              effectiveRating <= stage.maxRating + 50;

        bands.push({
          id: stage.id,
          y,
          label: stage.ratingBand,
          rank: stage.rankLabel,
          isCurrentBand,
        });
      });

      const pMap = new Map<string, NodePos>();
      for (const n of nodes) pMap.set(n.id, n);

      const edges = ALL_TOPIC_EDGES.filter(
        ([from, to]) => pMap.has(from) && pMap.has(to)
      );

      return {
        flowNodes: nodes,
        posMap: pMap,
        tierBands: bands,
        canvasHeight: Math.max(420, TOP_PAD + (visibleStages.length - 1) * ROW_GAP + 95),
        visibleEdges: edges,
      };
    }, [visibleStages, effectiveRating]);

  // Compute dynamic node status for the current user's rating + CF tag telemetry
  const getNodeStatus = (topic: RoadmapTopicNode) => {
    const manualDone = completedSet.has(topic.id);
    const liveTag = topic.cfTagKey ? tagStatsByKey.get(topic.cfTagKey) : undefined;
    const { min, max } = parseTopicRatingRange(topic.ratingRange);

    const isWeakSpot = Boolean(liveTag?.isWeak) && !manualDone;
    const isAutoCleared =
      !manualDone &&
      !isWeakSpot &&
      effectiveRating > 0 &&
      max < effectiveRating - 150;
    const isFocusBand =
      !manualDone &&
      (effectiveRating === 0
        ? topic.stageId === 1
        : min <= effectiveRating + 300 && max >= effectiveRating - 100);

    return {
      manualDone,
      isAutoCleared,
      isWeakSpot,
      isFocusBand,
      liveTag,
    };
  };

  const activeTopic = drawerTopicId ? topicMap.get(drawerTopicId) ?? null : null;

  // Dynamically pick top 3 recommended topics right now based on weak CF tags + current rating band
  const recommendedTopics = useMemo(() => {
    const visibleTopics = flowNodes
      .map((n) => topicMap.get(n.id))
      .filter((t): t is RoadmapTopicNode => Boolean(t));

    const uncompleted = visibleTopics.filter((t) => !completedSet.has(t.id));

    const scored = uncompleted.map((t) => {
      const { min, max } = parseTopicRatingRange(t.ratingRange);
      const liveTag = t.cfTagKey ? tagStatsByKey.get(t.cfTagKey) : undefined;
      let score = 0;

      // Strong boost if user's real CF tagStats say this topic is weak
      if (liveTag?.isWeak) score += 50;

      // Boost topics in the user's immediate growth window [rating - 50, rating + 300]
      if (effectiveRating === 0) {
        if (t.stageId === 1) score += 40;
      } else {
        if (min <= effectiveRating + 250 && max >= effectiveRating - 50) {
          score += 35;
        }
        // Slight preference for topics slightly above current rating
        const mid = (min + max) / 2;
        const dist = Math.abs(mid - (effectiveRating + 150));
        score += Math.max(0, 20 - dist / 40);
      }

      return { topic: t, score };
    });

    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, 3).map((s) => s.topic);
  }, [flowNodes, topicMap, completedSet, tagStatsByKey, effectiveRating]);

  const nextRecommendedId = recommendedTopics[0]?.id ?? null;

  const totalTopics = CP_ROADMAP_TOPICS.length;
  const completedCount = completedIds.length;
  const progressPct = Math.round(
    (completedCount / Math.max(1, totalTopics)) * 100
  );

  const handlePracticeInCoach = (topic: RoadmapTopicNode) => {
    const ratingContext =
      profile.rating > 0
        ? `I'm currently rated ${profile.rating} (${profile.rank}) aiming for ${settings.targetRating}. `
        : "I'm currently unrated on Codeforces. ";
    setDraftPrompt(`${ratingContext}${topic.coachPrompt}`);
    router.push("/coach");
  };

  const trackLabel =
    effectiveRating <= 0
      ? "Unrated → 1200 Pupil"
      : `${effectiveRating} → ${Math.max(effectiveRating + 250, settings.targetRating)} ${settings.targetRankLabel}`;

  const topBarLeft = (
    <div className="flex items-center gap-2.5 min-w-0">
      <h1 className="text-[14.5px] font-semibold text-[#fafafa] tracking-[-0.015em]">
        Dynamic CP Roadmap
      </h1>
      <span className="text-white/15">·</span>
      <span className="text-[12px] text-[#71717a] truncate">
        {totalTopics} topics adapted to {profile.rating > 0 ? `${profile.rating} ${profile.rank}` : "Unrated"}
      </span>
    </div>
  );

  const topBarRight = (
    <div className="flex items-center gap-2.5">
      <div className="flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11.5px] font-mono text-[#d4d4d8] tabular-nums">
        <span className="w-2 h-2 rounded-full bg-[#10b981]" />
        <span>
          {completedCount} / {totalTopics} mastered ({progressPct}%)
        </span>
      </div>
    </div>
  );

  const TRACK_OPTIONS: { id: RoadmapTrack; label: string }[] = [
    {
      id: "my-path",
      label:
        profile.rating > 0 ? `My Path (${profile.rating})` : "My Path (Unrated)",
    },
    { id: "unrated", label: "0 → 1200" },
    { id: "pupil", label: "850 → 1400" },
    { id: "expert", label: "1200 → 1650" },
    { id: "master", label: "1500 → 2100+" },
    { id: "all", label: `All ${totalTopics} Topics` },
  ];

  return (
    <AppShell topBarLeft={topBarLeft} topBarRight={topBarRight}>
      <div className="relative flex-1 min-h-0 overflow-y-auto">
        {/* Subtle Dot-Matrix Canvas Background */}
        <div
          className="min-h-full px-5 sm:px-8 py-6"
          style={{
            backgroundImage:
              "radial-gradient(rgba(255,255,255,0.065) 1px, transparent 1px)",
            backgroundSize: "24px 24px",
          }}
        >
          <div className="max-w-[1100px] mx-auto space-y-5">
            {/* Dynamic Personalized Roadmap Header + Track Switcher */}
            <div className="rounded-2xl bg-[#0e0e12]/95 border border-white/[0.085] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center shrink-0 mt-0.5">
                    <Compass className="w-4 h-4 text-[#fafafa]" />
                  </div>
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[14px] font-semibold text-[#fafafa]">
                        Personalized Path: {trackLabel}
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white/[0.05] border border-white/[0.09] font-mono text-[10.5px] text-[#a1a1aa]">
                        {flowNodes.length} active nodes
                      </span>
                    </div>
                    <p className="text-[12px] text-[#a1a1aa] leading-[18px]">
                      {effectiveRating === 0
                        ? "Starting from scratch: build fast I/O, complexity intuition, and basic math first before jumping into Pupil patterns."
                        : effectiveRating < 1100
                          ? `At ${effectiveRating}, skip re-learning syntax — sharpen arrays, greedy, two pointers, and basic number theory to break 1200 Pupil.`
                          : effectiveRating < 1450
                            ? `At ${effectiveRating}, foundations are cleared — focus on binary search, constructive invariants, bitmasks, and core graphs/DP to reach Expert.`
                            : `At ${effectiveRating}, push past Div. 2 C/D with trees, advanced DP, DSU/Segment Trees, string algorithms, and master-tier graph theory.`}
                    </p>
                  </div>
                </div>

                {/* Rating Track Switcher */}
                <div className="flex flex-wrap items-center gap-1 p-1 rounded-xl bg-[#09090b] border border-white/[0.08]">
                  {TRACK_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => setTrack(opt.id)}
                      className={`px-2.5 py-1 rounded-lg font-mono text-[11px] transition-colors cursor-pointer ${
                        track === opt.id
                          ? "bg-[#fafafa] text-[#09090b] font-semibold"
                          : "text-[#a1a1aa] hover:text-[#fafafa]"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Recommended Next Focus Pills */}
              {recommendedTopics.length > 0 && (
                <div className="flex flex-wrap items-center gap-2 pt-3 border-t border-white/[0.06]">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#71717a] mr-1">
                    <Target className="w-3 h-3 text-[#38bdf8]" />
                    <span>Recommended next:</span>
                  </span>
                  {recommendedTopics.map((topic, idx) => {
                    const liveTag = topic.cfTagKey
                      ? tagStatsByKey.get(topic.cfTagKey)
                      : undefined;
                    return (
                      <button
                        key={topic.id}
                        type="button"
                        onClick={() => setDrawerTopicId(topic.id)}
                        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.09] border border-white/[0.09] hover:border-white/[0.2] text-[12px] text-[#e4e4e7] transition-colors cursor-pointer"
                      >
                        <span className="font-mono text-[10px] text-[#71717a]">
                          #{idx + 1}
                        </span>
                        <span>{topic.shortTitle}</span>
                        {liveTag?.isWeak && (
                          <span className="px-1.5 py-0.2 rounded bg-amber-500/15 text-amber-300 font-mono text-[9.5px]">
                            Weak
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Legend */}
            <div className="flex flex-wrap items-center gap-4 px-1 text-[11px] text-[#71717a]">
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#fafafa]" />
                <span>Recommended Next</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#38bdf8]" />
                <span>Your Rating Band</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-amber-400" />
                <span>Weak Spot (from CF)</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-[#34d399]" />
                <span>Mastered</span>
              </span>
            </div>

            {/* VISUAL INTERACTIVE SKILL-TREE FLOWCHART CANVAS */}
            <div className="relative w-full overflow-x-auto pb-6">
              <div
                className="relative mx-auto min-w-[1040px] max-w-[1120px]"
                style={{ height: `${canvasHeight}px` }}
              >
                {/* Left-edge Subtle Rating Tier Markers (dedicated 0..108px gutter) */}
                {tierBands.map((tier) => (
                  <div
                    key={tier.id}
                    style={{ top: `${tier.y}px` }}
                    className="absolute left-0 -translate-y-1/2 pointer-events-none flex flex-col w-[104px] pr-2"
                  >
                    <span
                      className={`font-mono text-[9px] tracking-widest leading-tight ${
                        tier.isCurrentBand
                          ? "text-[#38bdf8] font-semibold"
                          : "text-[#52525b]"
                      }`}
                    >
                      {tier.rank}
                    </span>
                    <span className="font-mono text-[10px] text-[#3f3f46] whitespace-nowrap">
                      {tier.label}
                    </span>
                  </div>
                ))}

                {/* Curved SVG Flowchart Edges */}
                <svg
                  viewBox={`0 0 1120 ${canvasHeight}`}
                  className="absolute inset-0 w-full h-full pointer-events-none"
                  preserveAspectRatio="none"
                >
                  <defs>
                    <marker
                      id="arrow-muted"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="rgba(255,255,255,0.2)" />
                    </marker>
                    <marker
                      id="arrow-done"
                      viewBox="0 0 10 10"
                      refX="8"
                      refY="5"
                      markerWidth="5"
                      markerHeight="5"
                      orient="auto-start-reverse"
                    >
                      <path d="M 0 1.5 L 8 5 L 0 8.5 z" fill="#10b981" />
                    </marker>
                  </defs>

                  {visibleEdges.map(([fromId, toId]) => {
                    const from = posMap.get(fromId);
                    const to = posMap.get(toId);
                    if (!from || !to) return null;

                    const startY = from.y + 34;
                    const endY = to.y - 36;
                    const midY = (startY + endY) / 2;
                    const d = `M ${from.x} ${startY} C ${from.x} ${midY}, ${to.x} ${midY}, ${to.x} ${endY}`;

                    const isUnlocked = completedSet.has(fromId);
                    const isBothDone = isUnlocked && completedSet.has(toId);

                    return (
                      <path
                        key={`${fromId}-${toId}`}
                        d={d}
                        fill="none"
                        stroke={
                          isBothDone
                            ? "#10b981"
                            : isUnlocked
                              ? "rgba(52, 211, 153, 0.45)"
                              : "rgba(255, 255, 255, 0.13)"
                        }
                        strokeWidth={isBothDone ? 2 : 1.5}
                        strokeDasharray={isUnlocked ? undefined : "4 4"}
                        markerEnd={
                          isBothDone ? "url(#arrow-done)" : "url(#arrow-muted)"
                        }
                      />
                    );
                  })}
                </svg>

                {/* Interactive Flowchart Topic Nodes */}
                {flowNodes.map((pos) => {
                  const topic = topicMap.get(pos.id);
                  if (!topic) return null;
                  const {
                    manualDone,
                    isAutoCleared,
                    isWeakSpot,
                    isFocusBand,
                    liveTag,
                  } = getNodeStatus(topic);
                  const isSelected = drawerTopicId === topic.id;
                  const isNextUp = nextRecommendedId === topic.id;

                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setDrawerTopicId(topic.id)}
                      style={{
                        left: `${(pos.x / 1120) * 100}%`,
                        top: `${pos.y}px`,
                      }}
                      className={`group absolute -translate-x-1/2 -translate-y-1/2 w-[166px] rounded-2xl px-3 py-2.5 text-left border transition-all duration-200 cursor-pointer ${
                        isSelected
                          ? "bg-[#17171d] border-white/45 shadow-[0_0_0_1px_rgba(255,255,255,0.2),0_14px_34px_rgba(0,0,0,0.75)] scale-[1.03] z-20"
                          : manualDone
                            ? "bg-[#0c1512] border-[#10b981]/45 hover:border-[#34d399] shadow-[0_8px_24px_rgba(0,0,0,0.55)] z-10"
                            : isWeakSpot
                              ? "bg-[#17120c] border-amber-500/40 hover:border-amber-400 shadow-[0_8px_24px_rgba(0,0,0,0.6)] z-10"
                              : isNextUp
                                ? "bg-[#121217] border-white/35 hover:border-white/55 shadow-[0_0_24px_rgba(255,255,255,0.08),0_10px_28px_rgba(0,0,0,0.65)] z-10"
                                : isFocusBand
                                  ? "bg-[#0f131a] border-[#38bdf8]/35 hover:border-[#38bdf8]/65 shadow-[0_8px_24px_rgba(0,0,0,0.55)] z-10"
                                  : isAutoCleared
                                    ? "bg-[#0b0b0e]/80 border-white/[0.06] opacity-75 hover:opacity-100 hover:border-white/[0.18] z-10"
                                    : "bg-[#0e0e12]/95 border-white/[0.09] hover:border-white/[0.24] hover:bg-[#131318] shadow-[0_8px_24px_rgba(0,0,0,0.5)] z-10"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-1.5">
                        <span className="font-mono text-[9.5px] text-[#71717a] uppercase tracking-wider">
                          {topic.ratingRange}
                        </span>
                        {manualDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                        ) : isWeakSpot ? (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-300 font-mono text-[8.5px] font-semibold uppercase">
                            <AlertTriangle className="w-2.5 h-2.5" />
                            Weak
                          </span>
                        ) : isNextUp ? (
                          <span className="px-1.5 py-0.5 rounded bg-white text-[#09090b] font-mono text-[8.5px] font-bold uppercase">
                            Next
                          </span>
                        ) : isFocusBand ? (
                          <span className="px-1.5 py-0.5 rounded bg-[#38bdf8]/15 text-[#38bdf8] font-mono text-[8.5px] font-semibold uppercase">
                            Focus
                          </span>
                        ) : isAutoCleared ? (
                          <span className="font-mono text-[8.5px] text-[#52525b] uppercase">
                            Base
                          </span>
                        ) : (
                          <span className="w-1.5 h-1.5 rounded-full bg-white/[0.15] group-hover:bg-white/45 transition-colors" />
                        )}
                      </div>

                      <div className="text-[12.5px] font-semibold text-[#fafafa] mt-1 truncate">
                        {topic.shortTitle}
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1.5 text-[10px] text-[#71717a]">
                        <span>
                          {topic.videos.length}v · {topic.docs.length}d
                        </span>
                        {liveTag && liveTag.solved > 0 ? (
                          <span
                            className={`font-mono ${
                              liveTag.isWeak ? "text-amber-300" : "text-[#34d399]"
                            }`}
                          >
                            {liveTag.solved} AC
                          </span>
                        ) : (
                          <span>{topic.estimatedTime}</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* SLIDE-OVER TOPIC GUIDE DRAWER (Clean, zero permanent split scrollbar!) */}
        <AnimatePresence>
          {activeTopic && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.22 }}
                onClick={() => setDrawerTopicId(null)}
                className="fixed inset-0 z-40 bg-black/55 backdrop-blur-[2px]"
              />

              <motion.aside
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ duration: 0.36, ease: [0.22, 1, 0.36, 1] }}
                className="fixed top-2 right-2 bottom-2 z-50 w-full max-w-[490px] rounded-2xl bg-[#0c0c10] border border-white/[0.1] shadow-[0_24px_80px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
              >
                {/* Drawer Header */}
                <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between gap-3 bg-[#09090c]">
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.1] font-mono text-[11px] text-[#e4e4e7]">
                      <GitBranch className="w-3 h-3" />
                      <span>{activeTopic.ratingRange}</span>
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11.5px] text-[#71717a]">
                      <Clock className="w-3 h-3" />
                      <span>{activeTopic.estimatedTime}</span>
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleCompleted(activeTopic.id)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11.5px] font-medium border transition-colors cursor-pointer ${
                        completedSet.has(activeTopic.id)
                          ? "bg-[#10b981]/15 border-[#10b981]/35 text-[#34d399]"
                          : "bg-white/[0.05] hover:bg-white/[0.1] border-white/[0.1] text-[#e4e4e7]"
                      }`}
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>
                        {completedSet.has(activeTopic.id) ? "Completed" : "Mark Done"}
                      </span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setDrawerTopicId(null)}
                      aria-label="Close topic panel"
                      className="w-8 h-8 rounded-lg text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Drawer Body */}
                <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
                  <div className="space-y-3">
                    <h2 className="text-[20px] font-semibold text-[#fafafa] tracking-[-0.02em]">
                      {activeTopic.title}
                    </h2>
                    <p className="text-[13px] leading-[20px] text-[#a1a1aa]">
                      {activeTopic.summary}
                    </p>
                    <button
                      type="button"
                      onClick={() => handlePracticeInCoach(activeTopic)}
                      className="w-full py-2.5 px-4 rounded-xl btn-white text-[12.5px] font-semibold flex items-center justify-center gap-2 cursor-pointer"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Ask Monodot Coach to Teach &amp; Drill This</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Key Concepts */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">
                      Key Concepts to Master
                    </h3>
                    <div className="rounded-xl bg-[#09090c] border border-white/[0.07] p-3.5 space-y-2">
                      {activeTopic.keyConcepts.map((item, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2.5 text-[12.5px] leading-[19px] text-[#d4d4d8]"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-[#fafafa] mt-2 shrink-0" />
                          <span>{item}</span>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* YouTube Videos */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">
                      Best YouTube Videos
                    </h3>
                    <div className="space-y-2">
                      {activeTopic.videos.map((vid) => (
                        <a
                          key={vid.title}
                          href={vid.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group rounded-xl bg-[#09090c] border border-white/[0.075] hover:border-white/[0.2] p-3.5 flex items-center justify-between gap-3 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <PlayCircle className="w-5 h-5 text-[#38bdf8] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium text-[#fafafa]">
                                {vid.title}
                              </div>
                              <div className="text-[11.5px] text-[#71717a] mt-0.5">
                                {vid.creator} · {vid.durationOrType}
                              </div>
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-[#71717a] group-hover:text-[#fafafa] shrink-0" />
                        </a>
                      ))}
                    </div>
                  </section>

                  {/* Docs & Written Guides */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">
                      Documentation &amp; Guides
                    </h3>
                    <div className="space-y-2">
                      {activeTopic.docs.map((doc) => (
                        <a
                          key={doc.title}
                          href={doc.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="group rounded-xl bg-[#09090c] border border-white/[0.075] hover:border-white/[0.2] p-3.5 flex items-center justify-between gap-3 transition-colors"
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            <BookOpen className="w-5 h-5 text-[#34d399] shrink-0 mt-0.5" />
                            <div className="min-w-0">
                              <div className="text-[13px] font-medium text-[#fafafa]">
                                {doc.title}
                              </div>
                              <div className="text-[11.5px] text-[#71717a] mt-0.5">
                                {doc.creator} · {doc.durationOrType}
                              </div>
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 text-[#71717a] group-hover:text-[#fafafa] shrink-0" />
                        </a>
                      ))}
                    </div>
                  </section>

                  {/* Starter Problems */}
                  <section className="space-y-2">
                    <h3 className="text-[11px] font-semibold uppercase tracking-wider text-[#71717a]">
                      Starter Practice Problems
                    </h3>
                    <div className="rounded-xl bg-[#09090c] border border-white/[0.075] divide-y divide-white/[0.06] overflow-hidden">
                      {activeTopic.starterProblems.map((prob) => {
                        const isSolved = solvedProblemSet.has(prob.problemId);
                        return (
                          <div
                            key={prob.problemId}
                            className="px-3.5 py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex items-center gap-2">
                                {isSolved && (
                                  <CheckCircle2 className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                                )}
                                <span className="text-[12.5px] font-medium text-[#fafafa] truncate">
                                  {prob.name}
                                </span>
                                <span className="font-mono text-[11px] text-[#71717a]">
                                  {prob.problemId}
                                </span>
                              </div>
                              <div className="font-mono text-[10.5px] text-[#71717a]">
                                Rating {prob.rating}
                                {isSolved ? " · Solved ✓" : ""}
                              </div>
                            </div>

                            <Link
                              href={`/solve/${encodeURIComponent(prob.problemId)}?name=${encodeURIComponent(prob.name)}&rating=${prob.rating}&from=roadmap`}
                              className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full btn-subtle text-[11.5px] font-medium shrink-0"
                            >
                              <Code2 className="w-3 h-3 text-[#a1a1aa]" />
                              <span>Code</span>
                            </Link>
                          </div>
                        );
                      })}
                    </div>
                  </section>
                </div>
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </div>
    </AppShell>
  );
}
