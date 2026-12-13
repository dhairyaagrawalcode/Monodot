"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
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
  X,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useMonodot } from "@/context/monodot-context";
import { CP_ROADMAP_TOPICS, RoadmapTopicNode } from "@/lib/cp-roadmap";

const ROADMAP_STORAGE_KEY = "monodot_roadmap_completed_v1";

// Visual DAG canvas coordinates (viewBox 1000 x 880) — true NeetCode / roadmap.sh skill tree
interface NodePos {
  id: string;
  x: number; // center X in 0..1000
  y: number; // center Y in 0..880
}

const FLOW_NODES: NodePos[] = [
  // Row 1: Foundations (0 -> 900)
  { id: "setup-fast-io", x: 350, y: 78 },
  { id: "time-complexity", x: 650, y: 78 },

  // Row 2: Core Arrays & Prefix Spine
  { id: "arrays-prefix-sums", x: 500, y: 210 },

  // Row 3: Pupil Pillars (900 -> 1200)
  { id: "sorting-greedy", x: 200, y: 355 },
  { id: "two-pointers", x: 500, y: 355 },
  { id: "number-theory-basics", x: 800, y: 355 },

  // Row 4: Specialist Toolkit (1200 -> 1400)
  { id: "binary-search", x: 200, y: 505 },
  { id: "bitmasks-xor", x: 500, y: 505 },
  { id: "recursion-backtracking", x: 800, y: 505 },

  // Row 5: Expert Pillars (1400 -> 1600)
  { id: "graphs-bfs-dfs", x: 145, y: 660 },
  { id: "shortest-paths", x: 382, y: 660 },
  { id: "trees-dfs", x: 618, y: 660 },
  { id: "dynamic-programming", x: 855, y: 660 },

  // Row 6: Candidate Master (1600 -> 1900)
  { id: "dsu-segment-trees", x: 500, y: 808 },
];

const FLOW_EDGES: [string, string][] = [
  ["setup-fast-io", "arrays-prefix-sums"],
  ["time-complexity", "arrays-prefix-sums"],
  ["arrays-prefix-sums", "sorting-greedy"],
  ["arrays-prefix-sums", "two-pointers"],
  ["arrays-prefix-sums", "number-theory-basics"],
  ["sorting-greedy", "binary-search"],
  ["two-pointers", "binary-search"],
  ["two-pointers", "bitmasks-xor"],
  ["number-theory-basics", "bitmasks-xor"],
  ["number-theory-basics", "recursion-backtracking"],
  ["binary-search", "graphs-bfs-dfs"],
  ["bitmasks-xor", "shortest-paths"],
  ["recursion-backtracking", "trees-dfs"],
  ["recursion-backtracking", "dynamic-programming"],
  ["graphs-bfs-dfs", "dsu-segment-trees"],
  ["shortest-paths", "dsu-segment-trees"],
  ["trees-dfs", "dsu-segment-trees"],
  ["dynamic-programming", "dsu-segment-trees"],
];

const TIER_BANDS = [
  { y: 78, label: "0 → 900", rank: "NEWBIE" },
  { y: 210, label: "800 → 1000", rank: "BASICS" },
  { y: 355, label: "900 → 1200", rank: "PUPIL" },
  { y: 505, label: "1200 → 1400", rank: "SPECIALIST" },
  { y: 660, label: "1400 → 1600", rank: "EXPERT" },
  { y: 808, label: "1600 → 1900", rank: "CM" },
];

export default function BeginnerCPRoadmapPage() {
  const router = useRouter();
  const { analytics, setDraftPrompt } = useMonodot();

  const [completedIds, setCompletedIds] = useState<string[]>([]);
  const [drawerTopicId, setDrawerTopicId] = useState<string | null>(null);
  const [showStartGuide, setShowStartGuide] = useState(true);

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
    const map = new Map<string, { solved: number; accuracy: number }>();
    for (const ts of analytics.tagStats ?? []) {
      map.set(ts.tag.toLowerCase(), { solved: ts.solved, accuracy: ts.accuracy });
    }
    return map;
  }, [analytics.tagStats]);

  const topicMap = useMemo(() => {
    const map = new Map<string, RoadmapTopicNode>();
    for (const t of CP_ROADMAP_TOPICS) map.set(t.id, t);
    return map;
  }, []);

  const posMap = useMemo(() => {
    const map = new Map<string, NodePos>();
    for (const p of FLOW_NODES) map.set(p.id, p);
    return map;
  }, []);

  const activeTopic = drawerTopicId ? topicMap.get(drawerTopicId) ?? null : null;

  // Recommend the very next uncompleted topic in order
  const nextRecommendedId = useMemo(() => {
    const first = CP_ROADMAP_TOPICS.find((t) => !completedSet.has(t.id));
    return first?.id ?? null;
  }, [completedSet]);

  const totalTopics = CP_ROADMAP_TOPICS.length;
  const completedCount = completedIds.length;
  const progressPct = Math.round((completedCount / Math.max(1, totalTopics)) * 100);

  const handlePracticeInCoach = (topic: RoadmapTopicNode) => {
    setDraftPrompt(topic.coachPrompt);
    router.push("/coach");
  };

  const topBarLeft = (
    <div className="flex items-center gap-2.5 min-w-0">
      <h1 className="text-[14.5px] font-semibold text-[#fafafa] tracking-[-0.015em]">
        Beginner CP Roadmap
      </h1>
      <span className="text-white/15">·</span>
      <span className="text-[12px] text-[#71717a] truncate">
        Click any node for YouTube videos, docs &amp; starter problems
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
          <div className="max-w-[1060px] mx-auto space-y-5">
            {/* Step 0: New to Competitive Programming Quickstart Banner */}
            {showStartGuide && (
              <div className="rounded-2xl bg-[#0e0e12]/95 border border-white/[0.085] px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                <div className="flex items-start gap-3 min-w-0 flex-1">
                  <div className="w-9 h-9 rounded-xl bg-white/[0.06] border border-white/[0.1] flex items-center justify-center shrink-0 mt-0.5">
                    <Compass className="w-4 h-4 text-[#fafafa]" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-[13.5px] font-semibold text-[#fafafa]">
                      Brand new to Codeforces? Follow this skill tree top-to-bottom.
                    </div>
                    <div className="text-[12px] text-[#a1a1aa] leading-[18px]">
                      1. Pick <strong className="text-[#e4e4e7]">C++20</strong> (recommended) or Python 3 &nbsp;·&nbsp; 2. Give every <strong className="text-[#e4e4e7]">Div. 4 &amp; Div. 3</strong> round &nbsp;·&nbsp; 3. Click any node below to watch the best video, read the guide, and solve 2 starter problems.
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowStartGuide(false)}
                  aria-label="Dismiss guide"
                  className="text-[#71717a] hover:text-[#fafafa] p-1 rounded-lg hover:bg-white/[0.06] cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            )}

            {/* VISUAL INTERACTIVE SKILL-TREE FLOWCHART CANVAS */}
            <div className="relative w-full overflow-x-auto pb-6">
              <div className="relative mx-auto min-w-[860px] max-w-[1000px] h-[890px]">
                {/* Left-edge Subtle Rating Tier Markers */}
                {TIER_BANDS.map((tier) => (
                  <div
                    key={tier.rank}
                    style={{ top: `${tier.y}px` }}
                    className="absolute left-0 -translate-y-1/2 pointer-events-none hidden xl:flex flex-col"
                  >
                    <span className="font-mono text-[9.5px] tracking-widest text-[#52525b]">
                      {tier.rank}
                    </span>
                    <span className="font-mono text-[10px] text-[#3f3f46]">
                      {tier.label}
                    </span>
                  </div>
                ))}

                {/* Curved SVG Flowchart Edges */}
                <svg
                  viewBox="0 0 1000 890"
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

                  {FLOW_EDGES.map(([fromId, toId]) => {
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
                {FLOW_NODES.map((pos) => {
                  const topic = topicMap.get(pos.id);
                  if (!topic) return null;
                  const isDone = completedSet.has(topic.id);
                  const isSelected = drawerTopicId === topic.id;
                  const isNextUp = nextRecommendedId === topic.id;
                  const liveTag = topic.cfTagKey
                    ? tagStatsByKey.get(topic.cfTagKey)
                    : undefined;

                  return (
                    <button
                      key={topic.id}
                      type="button"
                      onClick={() => setDrawerTopicId(topic.id)}
                      style={{
                        left: `${(pos.x / 1000) * 100}%`,
                        top: `${pos.y}px`,
                      }}
                      className={`group absolute -translate-x-1/2 -translate-y-1/2 w-[198px] rounded-2xl px-3.5 py-3 text-left border transition-all duration-200 cursor-pointer ${
                        isSelected
                          ? "bg-[#17171d] border-white/45 shadow-[0_0_0_1px_rgba(255,255,255,0.2),0_14px_34px_rgba(0,0,0,0.75)] scale-[1.03] z-20"
                          : isDone
                            ? "bg-[#0c1512] border-[#10b981]/45 hover:border-[#34d399] shadow-[0_8px_24px_rgba(0,0,0,0.55)] z-10"
                            : isNextUp
                              ? "bg-[#121217] border-white/30 hover:border-white/50 shadow-[0_0_24px_rgba(255,255,255,0.06),0_10px_28px_rgba(0,0,0,0.65)] z-10"
                              : "bg-[#0e0e12]/95 border-white/[0.09] hover:border-white/[0.24] hover:bg-[#131318] shadow-[0_8px_24px_rgba(0,0,0,0.5)] z-10"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-[10px] text-[#71717a] uppercase tracking-wider">
                          {topic.ratingRange}
                        </span>
                        {isDone ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#34d399] shrink-0" />
                        ) : isNextUp ? (
                          <span className="px-1.5 py-0.5 rounded bg-white text-[#09090b] font-mono text-[9px] font-bold uppercase">
                            Start
                          </span>
                        ) : (
                          <span className="w-2 h-2 rounded-full bg-white/[0.15] group-hover:bg-white/45 transition-colors" />
                        )}
                      </div>

                      <div className="text-[13px] font-semibold text-[#fafafa] mt-1 truncate">
                        {topic.shortTitle}
                      </div>

                      <div className="flex items-center justify-between gap-2 mt-1.5 text-[10.5px] text-[#71717a]">
                        <span>
                          {topic.videos.length}v · {topic.docs.length}d
                        </span>
                        {liveTag && liveTag.solved > 0 ? (
                          <span className="font-mono text-[#34d399]">
                            {liveTag.solved} solved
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
