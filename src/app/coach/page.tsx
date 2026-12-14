"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUp,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  Eye,
  EyeOff,
  Lightbulb,
  Loader2,
  Pause,
  Play,
  PlayCircle,
  RefreshCw,
  RotateCcw,
  Timer,
} from "lucide-react";
import { AppShell, MonodotMark } from "@/components/app-shell";
import { useMonodot } from "@/context/monodot-context";
import { buildRealActivitySummary } from "@/lib/cf/activity";
import { ChatCodeBlock, ChatMessage, RecommendedProblem } from "@/types/monodot";

function formatRichMarkdown(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={idx} className="font-semibold text-[#fafafa]">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`")) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded bg-white/[0.07] border border-white/[0.09] font-mono text-[12.5px] text-[#e4e4e7]"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

function CoachCodeCard({ block }: { block: ChatCodeBlock }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(block.code).catch(() => {});
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="rounded-xl bg-[#0b0b0f] border border-white/[0.09] overflow-hidden">
      <div className="px-4 py-2.5 border-b border-white/[0.07] bg-white/[0.02] flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <Code2 className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
          <span className="text-[12.5px] font-medium text-[#fafafa] truncate">
            {block.title || `${block.language} Solution`}
          </span>
          <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] font-mono text-[10.5px] text-[#a1a1aa]">
            {block.language}
          </span>
          {block.complexity && (
            <span className="hidden sm:inline px-2 py-0.5 rounded bg-[#10b981]/10 border border-[#10b981]/20 font-mono text-[10.5px] text-[#34d399]">
              {block.complexity}
            </span>
          )}
        </div>
        <button
          type="button"
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.1] border border-white/[0.08] text-[11.5px] text-[#d4d4d8] hover:text-[#fafafa] transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-[#34d399]" />
              <span className="text-[#34d399]">Copied</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>Copy code</span>
            </>
          )}
        </button>
      </div>
      <pre className="p-4 overflow-x-auto font-mono text-[12.5px] leading-[20px] text-[#e4e4e7]">
        <code>{block.code}</code>
      </pre>
    </div>
  );
}

function formatMessageTime(iso: string) {
  try {
    return new Date(iso).toLocaleTimeString([], {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function formatStopwatch(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function buildThreeStepHints(problem: RecommendedProblem): [string, string, string] {
  const tags = problem.tags.map((t) => t.toLowerCase());
  const primary = problem.tags[0] || "observation";

  if (tags.some((t) => t.includes("dp"))) {
    return [
      "Start small: trace the first 2–3 examples by hand and ask what information from the past actually matters for the next choice.",
      "Define a simple state (like prefix index + smallest constraint) so you don't repeat the same subproblem twice.",
      "Double-check your base cases (0 or 1 element) and make sure the table size fits comfortably in memory and time.",
    ];
  }
  if (tags.some((t) => t.includes("binary search"))) {
    return [
      "Instead of finding the exact answer directly, ask: if someone gives me a candidate value X, can I quickly check if X works?",
      "Verify that the check is monotonic (all values on one side work, all values on the other side fail), then binary search on X.",
      "Watch out for infinite loops on `mid`, inclusive/exclusive bounds, and 64-bit overflow when computing `low + high`.",
    ];
  }
  if (tags.some((t) => t.includes("graph") || t.includes("tree") || t.includes("dfs"))) {
    return [
      "Draw the sample input as nodes and edges. Notice whether the structure is a tree, a DAG, or has cycles.",
      "Think about what a single DFS or BFS pass can compute (distances, subtree sizes, or connected components).",
      "Check disconnected components, `n = 1`, and reset visited arrays cleanly for every test case.",
    ];
  }
  if (tags.some((t) => t.includes("greedy") || t.includes("sort"))) {
    return [
      "Look at the extreme elements first (smallest, largest, or earliest ending) and test whether picking one is always safe.",
      "Try sorting the input or maintaining a running best/prefix value so each step makes a locally optimal choice.",
      "Test your greedy rule on a tiny counter-example before coding — watch for equal values and tie-breaking.",
    ];
  }
  if (tags.some((t) => t.includes("math") || t.includes("number theory"))) {
    return [
      "Write out answers for small inputs (n = 1, 2, 3, 4, 5) to spot a pattern or parity rule before writing code.",
      "Look for invariants: what stays unchanged after an operation (sum, parity, gcd, or remainder)?",
      "Use 64-bit integers (`long long` / `int64`) for intermediate products and check modulo / division-by-zero edge cases.",
    ];
  }

  return [
    problem.whyRecommended ||
      "Read the constraints first — the maximum value of N tells you whether O(N), O(N log N), or O(N²) is expected.",
    `Break the problem down around its core idea (${primary}) and work through one sample test case step by step.`,
    "Before submitting, check edge cases: minimum N, all equal values, large numbers (64-bit), and multiple test cases.",
  ];
}

function GuidedProblemRow({
  problem,
  globalHideTags,
  isSolved,
  isSaved,
  wrongAttempts,
  index,
  isSyncing,
  onSync,
  onToggleBookmark,
  onAskDeeperHint,
}: {
  problem: RecommendedProblem;
  globalHideTags: boolean;
  isSolved: boolean;
  isSaved: boolean;
  wrongAttempts: number;
  index: number;
  isSyncing: boolean;
  onSync: () => void;
  onToggleBookmark: () => void;
  onAskDeeperHint: (problem: RecommendedProblem) => void;
}) {
  const [tagsRevealed, setTagsRevealed] = useState(false);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [hintLevel, setHintLevel] = useState(1);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);

  useEffect(() => {
    if (!timerRunning) return;
    const id = setInterval(() => {
      setElapsedSec((s) => s + 1);
    }, 1000);
    return () => clearInterval(id);
  }, [timerRunning]);

  const showMeta = !globalHideTags || isSolved || tagsRevealed;
  const hints = useMemo(() => buildThreeStepHints(problem), [problem]);
  const hintTitles = ["1. Where to start", "2. Key idea", "3. Watch out for"];

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2, delay: index * 0.05 }}
      className="transition-colors hover:bg-white/[0.02]"
    >
      <div className="px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
        {/* Left: Number + Title + Plain Status */}
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <span
            className={`w-6 h-6 rounded-full flex items-center justify-center font-mono text-[11px] font-semibold shrink-0 ${
              isSolved
                ? "bg-[#10b981]/20 text-[#34d399] border border-[#10b981]/35"
                : "bg-white/[0.06] text-[#a1a1aa] border border-white/[0.09]"
            }`}
          >
            {isSolved ? "✓" : index + 1}
          </span>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[14px] font-medium text-[#fafafa]">
                {problem.name}
              </span>
              <span className="font-mono text-[11.5px] text-[#71717a] tabular-nums">
                {problem.problemId}
              </span>
              {problem.isContestUpsolve && (
                <span className="px-2 py-0.5 rounded-full bg-[#f59e0b]/12 border border-[#f59e0b]/30 text-[10.5px] font-medium text-[#fbbf24]">
                  Last Contest Upsolve
                </span>
              )}
            </div>

            {problem.whyRecommended && (
              <p className="text-[12px] text-[#a1a1aa] mt-1 leading-[17px]">
                {problem.whyRecommended}
              </p>
            )}

            <div className="flex flex-wrap items-center gap-2 mt-1">
              {isSolved ? (
                <span className="text-[11.5px] text-[#34d399] font-medium">
                  Done ✓
                </span>
              ) : wrongAttempts > 0 ? (
                <span className="text-[11.5px] text-[#fb7185] font-medium">
                  Tried ({wrongAttempts} {wrongAttempts === 1 ? "attempt" : "attempts"})
                </span>
              ) : (
                <span className="text-[11.5px] text-[#71717a]">To Do</span>
              )}

              <span className="text-white/15">·</span>

              {showMeta ? (
                <span className="text-[11.5px] text-[#a1a1aa] tabular-nums">
                  Rating {problem.rating}
                  {problem.tags.length > 0
                    ? ` · ${problem.tags.slice(0, 2).join(", ")}`
                    : ""}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => setTagsRevealed(true)}
                  className="inline-flex items-center gap-1 text-[11.5px] text-[#71717a] hover:text-[#fafafa] transition-colors cursor-pointer"
                >
                  <Eye className="w-3 h-3" />
                  <span>Show rating &amp; tags</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right: Bookmark + Hint & Timer + Solve on CF */}
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleBookmark}
            title={isSaved ? "Remove from Bookmarks" : "Save to Bookmarks"}
            aria-label={isSaved ? "Remove from Bookmarks" : "Save to Bookmarks"}
            className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
              isSaved
                ? "bg-white/[0.1] border-white/[0.22] text-[#fafafa]"
                : "bg-white/[0.03] border-white/[0.08] text-[#71717a] hover:text-[#fafafa] hover:border-white/[0.18]"
            }`}
          >
            <Bookmark
              className={`w-3.5 h-3.5 ${isSaved ? "fill-current" : ""}`}
            />
          </button>

          {!isSolved && (
            <button
              type="button"
              onClick={() => setDrawerOpen((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-[12px] font-medium transition-all cursor-pointer ${
                drawerOpen
                  ? "bg-white/[0.11] border border-white/[0.2] text-[#fafafa]"
                  : "btn-subtle"
              }`}
            >
              <Lightbulb className="w-3.5 h-3.5 text-[#a1a1aa]" />
              <span>{drawerOpen ? "Hide Hints" : "Hints & Timer"}</span>
              {elapsedSec > 0 && (
                <span className="font-mono text-[11px] text-[#34d399] tabular-nums ml-0.5">
                  {formatStopwatch(elapsedSec)}
                </span>
              )}
            </button>
          )}

          <Link
            href={`/solve/${encodeURIComponent(problem.problemId)}?name=${encodeURIComponent(problem.name)}&rating=${problem.rating}&from=coach`}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-subtle text-[12px] font-medium transition-all"
          >
            <Code2 className="w-3.5 h-3.5 text-[#a1a1aa]" />
            <span>Code</span>
          </Link>

          <a
            href={problem.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => {
              if (!isSolved && elapsedSec === 0) {
                setTimerRunning(true);
              }
            }}
            className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold transition-all ${
              isSolved ? "btn-subtle" : "btn-white"
            }`}
          >
            {isSolved ? "Open ↗" : "Solve on Codeforces ↗"}
          </a>
        </div>
      </div>

      {/* Calm Inline Guided Solve Drawer (Stopwatch + 3-Step Non-Spoiler Hints) */}
      <AnimatePresence>
        {drawerOpen && !isSolved && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="mx-4 mb-4 p-4 rounded-xl bg-[#0a0a0d] border border-white/[0.08] space-y-4">
              {/* Solve Timer Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-white/[0.06]">
                <div className="flex items-center gap-2.5">
                  <Timer className="w-4 h-4 text-[#a1a1aa]" />
                  <span className="text-[12.5px] text-[#d4d4d8] font-medium">
                    Solve Timer
                  </span>
                  <span className="font-mono text-[14px] text-[#fafafa] font-semibold tabular-nums px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08]">
                    {formatStopwatch(elapsedSec)}
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setTimerRunning((r) => !r)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/[0.06] hover:bg-white/[0.11] border border-white/[0.1] text-[11.5px] text-[#fafafa] font-medium transition-colors cursor-pointer"
                  >
                    {timerRunning ? (
                      <>
                        <Pause className="w-3 h-3" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="w-3 h-3" />
                        <span>{elapsedSec > 0 ? "Resume" : "Start Timer"}</span>
                      </>
                    )}
                  </button>
                  {elapsedSec > 0 && (
                    <button
                      type="button"
                      onClick={() => {
                        setTimerRunning(false);
                        setElapsedSec(0);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11.5px] text-[#71717a] hover:text-[#fafafa] transition-colors cursor-pointer"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset</span>
                    </button>
                  )}
                </div>
              </div>

              {/* 3-Step Non-Spoiler Hints */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-[12px] font-medium text-[#a1a1aa]">
                    Step-by-step hints (no spoilers)
                  </span>
                  <span className="font-mono text-[11px] text-[#71717a]">
                    {hintLevel} of 3 shown
                  </span>
                </div>

                <div className="space-y-2">
                  {hints.slice(0, hintLevel).map((hintText, idx) => (
                    <div
                      key={idx}
                      className="rounded-lg bg-white/[0.03] border border-white/[0.07] px-3.5 py-2.5"
                    >
                      <div className="text-[11.5px] font-semibold text-[#fafafa] mb-0.5">
                        {hintTitles[idx]}
                      </div>
                      <p className="text-[12.5px] leading-[19px] text-[#a1a1aa]">
                        {hintText}
                      </p>
                    </div>
                  ))}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <div className="flex flex-wrap items-center gap-2">
                    {hintLevel < 3 ? (
                      <button
                        type="button"
                        onClick={() => setHintLevel((l) => Math.min(3, l + 1))}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[12px] text-[#fafafa] font-medium transition-colors cursor-pointer"
                      >
                        <Lightbulb className="w-3.5 h-3.5 text-[#f59e0b]" />
                        <span>Show Hint {hintLevel + 1}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onAskDeeperHint(problem)}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.09] text-[12px] text-[#fafafa] font-medium transition-colors cursor-pointer"
                      >
                        <span>Ask Coach for a deeper hint</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={onSync}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#10b981]/12 hover:bg-[#10b981]/20 border border-[#10b981]/25 text-[12px] text-[#34d399] font-medium transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {isSyncing
                        ? "Checking Codeforces..."
                        : "I Submitted — Check Codeforces"}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

const THINKING_STEPS = [
  "Checking your recent Codeforces solves...",
  "Picking fresh problems you haven't solved yet...",
  "Finding the best short video or guide for you...",
];

export default function TodayCoachPage() {
  const {
    hydrated,
    profile,
    analytics,
    settings,
    updateSettings,
    dailySession,
    dailyPromptsUsed,
    dailyPromptLimit,
    recordDailyPromptUsed,
    aiDisabledForUser,
    adminConfig,
    seenProblemIds,
    curatedResources,
    featuredPrompts,
    timeRemainingLabel,
    isSyncing,
    syncCodeforcesNow,
    appendMessages,
    clearTodaysDesk,
    draftPrompt,
    setDraftPrompt,
    isBookmarked,
    toggleBookmark,
  } = useMonodot();

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [thinkingIdx, setThinkingIdx] = useState(0);
  const [expandedDetailsId, setExpandedDetailsId] = useState<string | null>(null);
  const [streakDays, setStreakDays] = useState(0);
  const [dynamicChips, setDynamicChips] = useState<
    { text: string; isTrending?: boolean }[]
  >([]);
  const [chipsLoaded, setChipsLoaded] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const followUpRef = useRef<HTMLInputElement | null>(null);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    const weakest = analytics.tagStats.find((t) => t.isWeak)?.displayName || "";
    const latestContest = analytics.contests[0];
    const missed = latestContest?.problems.find(
      (p) => p.status === "FAILED" || p.status === "UPSOLVE"
    );
    const params = new URLSearchParams({
      rating: String(profile.rating || 1200),
      targetRating: String(settings.targetRating || 1600),
      targetRankLabel: settings.targetRankLabel || "Expert",
      ...(weakest ? { weakTag: weakest } : {}),
      ...(latestContest?.contestName
        ? { lastContestName: latestContest.contestName }
        : {}),
      ...(missed ? { missedProblemLabel: `${missed.contestId}${missed.index}` } : {}),
    });

    fetch(`/api/prompts/trending?${params.toString()}`)
      .then((r) => r.json())
      .then((data) => {
        if (active && Array.isArray(data.chips) && data.chips.length > 0) {
          setDynamicChips(data.chips);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setChipsLoaded(true);
      });

    return () => {
      active = false;
    };
  }, [
    hydrated,
    profile.rating,
    settings.targetRating,
    settings.targetRankLabel,
    analytics.tagStats,
    analytics.contests,
    dailySession.messages.length,
  ]);

  useEffect(() => {
    if (draftPrompt) {
      setInput(draftPrompt);
      setDraftPrompt("");
      setTimeout(() => {
        textareaRef.current?.focus();
        followUpRef.current?.focus();
      }, 50);
    }
  }, [draftPrompt, setDraftPrompt]);

  useEffect(() => {
    if (!isLoading) {
      setThinkingIdx(0);
      return;
    }
    const id = setInterval(() => {
      setThinkingIdx((prev) => (prev + 1) % THINKING_STEPS.length);
    }, 650);
    return () => clearInterval(id);
  }, [isLoading]);

  useEffect(() => {
    if (dailySession.messages.length > 0) {
      bottomRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [dailySession.messages.length, isLoading]);

  const solvedSet = useMemo(
    () => new Set(analytics.solvedProblemIds),
    [analytics.solvedProblemIds]
  );

  useEffect(() => {
    setStreakDays(
      buildRealActivitySummary(analytics.activityByDay, settings.timezone)
        .currentStreak
    );
  }, [analytics.activityByDay, settings.timezone]);

  const solvedToday = analytics.solvedTodayCount;
  const dailyGoal = settings.dailyProblemGoal;
  const goalComplete = solvedToday >= dailyGoal;

  const hasConversation = dailySession.messages.length > 0;
  const remainingPrompts = Math.max(0, dailyPromptLimit - dailyPromptsUsed);
  const limitReached = aiDisabledForUser || remainingPrompts <= 0;
  const usagePct = Math.min(
    100,
    Math.round((dailyPromptsUsed / Math.max(1, dailyPromptLimit)) * 100)
  );

  const sendPrompt = async (promptText: string) => {
    const trimmed = promptText.trim();
    if (!trimmed || isLoading) return;
    if (limitReached) {
      appendMessages([
        {
          id: `limit-${Date.now()}`,
          role: "assistant",
          content: `You've reached your daily limit of **${dailyPromptLimit} prompts** today. Your quota resets fresh at midnight (${timeRemainingLabel}).`,
          contextLabel: "Daily Limit Reached",
          createdAt: new Date().toISOString(),
        },
      ]);
      return;
    }

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: "user",
      content: trimmed,
      createdAt: new Date().toISOString(),
    };

    const todayIds = dailySession.messages.flatMap((m) =>
      (m.problems ?? []).map((p) => p.problemId)
    );
    const excludeProblemIds = Array.from(
      new Set([...seenProblemIds, ...todayIds])
    );

    const recentHistory = dailySession.messages.slice(-4).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    recordDailyPromptUsed();
    appendMessages([userMsg]);
    setInput("");
    setIsLoading(true);

    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: trimmed,
          profile,
          analytics,
          settings,
          excludeProblemIds,
          recentHistory,
          maxProblemsPerReply: adminConfig.maxProblemsPerReply,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not reach Coach.");

      const assistantMsg: ChatMessage = {
        id: `a-${Date.now()}`,
        role: "assistant",
        content: data.message,
        guidingQuestion: data.guidingQuestion,
        contextLabel: data.contextLabel,
        codeBlock: data.codeBlock,
        resources: data.resources ?? [],
        problems: data.problems ?? [],
        createdAt: new Date().toISOString(),
      };
      const newPids = (data.problems ?? []).map(
        (p: RecommendedProblem) => p.problemId
      );
      appendMessages([assistantMsg], newPids);
    } catch (err) {
      appendMessages([
        {
          id: `err-${Date.now()}`,
          role: "assistant",
          content:
            err instanceof Error
              ? err.message
              : "Could not reach Monodot Coach right now. Try again in a moment.",
          contextLabel: "Notice",
          createdAt: new Date().toISOString(),
        },
      ]);
    } finally {
      setIsLoading(false);
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void sendPrompt(input);
  };

  const topBarLeft = (
    <div className="flex items-center gap-2.5 min-w-0">
      <h1 className="text-[14.5px] font-semibold text-[#fafafa] tracking-[-0.015em]">
        Today
      </h1>
      <span className="text-white/15">·</span>
      <span className="text-[12px] text-[#71717a] truncate">
        {hasConversation
          ? "Your plan for today"
          : `Resets tonight (${timeRemainingLabel})`}
      </span>
    </div>
  );

  const usagePill = (
    <div
      title={`${remainingPrompts} of ${dailyPromptLimit} daily prompts remaining · Resets at midnight (${timeRemainingLabel})`}
      className={`inline-flex items-center gap-2 px-2.5 py-1 rounded-full border text-[11px] font-mono tabular-nums ${
        limitReached
          ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
          : remainingPrompts <= 4
            ? "bg-amber-500/10 border-amber-500/25 text-amber-300"
            : "bg-white/[0.03] border-white/[0.08] text-[#a1a1aa]"
      }`}
    >
      <span className="w-12 h-1.5 rounded-full bg-white/[0.08] overflow-hidden hidden sm:inline-block">
        <span
          className={`block h-full rounded-full transition-all ${
            limitReached
              ? "bg-rose-400"
              : remainingPrompts <= 4
                ? "bg-amber-400"
                : "bg-[#fafafa]"
          }`}
          style={{ width: `${usagePct}%` }}
        />
      </span>
      <span>
        {dailyPromptsUsed}/{dailyPromptLimit} prompts
      </span>
    </div>
  );

  const topBarRight = (
    <div className="flex items-center gap-2.5">
      {usagePill}
      {hasConversation && (
        <button
          type="button"
          onClick={clearTodaysDesk}
          className="px-3 py-1.5 rounded-full btn-subtle text-[12px] font-medium cursor-pointer"
        >
          Start Fresh
        </button>
      )}
    </div>
  );

  return (
    <AppShell topBarLeft={topBarLeft} topBarRight={topBarRight}>
      {!hasConversation ? (
        /* MINIMAL, CALM TODAY WORKSPACE */
        <div className="flex-1 overflow-y-auto px-6 py-8">
          <div className="max-w-[680px] w-full mx-auto min-h-full flex flex-col justify-between gap-6">
            <div className="my-auto space-y-6">
              <motion.div
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
                className="text-center space-y-2.5"
              >
                <div className="flex justify-center">
                  <MonodotMark className="w-12 h-12" />
                </div>
                <h2 className="text-[28px] sm:text-[34px] leading-[1.15] tracking-[-0.03em] font-semibold text-[#fafafa]">
                  What are we practicing today?
                </h2>
              </motion.div>

              {/* Clean, Focused Chat Box (Smooth rise on load) */}
              <motion.form
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.5, delay: 0.08, ease: [0.22, 1, 0.36, 1] }}
                onSubmit={handleFormSubmit}
                className="w-full rounded-[20px] composer-shell p-4 sm:p-5"
              >
                <textarea
                  ref={textareaRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      void sendPrompt(input);
                    }
                  }}
                  rows={2}
                  placeholder={`Ask for today's problems, contest review, or a topic guide...`}
                  className="w-full bg-transparent border-0 p-0 focus:ring-0 focus:outline-none resize-none text-[14.5px] leading-[22px] text-[#fafafa] placeholder:text-[#52525b]"
                />

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 mt-2 border-t border-white/[0.06]">
                  <button
                    type="button"
                    onClick={() =>
                      updateSettings({ spoilerShield: !settings.spoilerShield })
                    }
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] hover:border-white/25 text-[11.5px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                  >
                    {settings.spoilerShield ? (
                      <EyeOff className="w-3 h-3" />
                    ) : (
                      <Eye className="w-3 h-3" />
                    )}
                    <span>
                      Hide tags: {settings.spoilerShield ? "On" : "Off"}
                    </span>
                  </button>

                  <button
                    type="submit"
                    disabled={isLoading || !input.trim() || limitReached}
                    aria-label="Send message"
                    className="w-8 h-8 rounded-full btn-white flex items-center justify-center disabled:opacity-35 cursor-pointer"
                  >
                    <ArrowUp className="w-4 h-4" />
                  </button>
                </div>
              </motion.form>

              {/* Dynamic Personalized & Trending Quick Prompt Chips (Skeleton -> Smooth Staggered Fade) */}
              <div className="flex flex-wrap items-center justify-center gap-2 min-h-[72px]">
                {!hydrated || !chipsLoaded ? (
                  <>
                    <div className="h-8 w-56 rounded-full bg-white/[0.04] border border-white/[0.06] animate-pulse" />
                    <div className="h-8 w-64 rounded-full bg-white/[0.04] border border-white/[0.06] animate-pulse" />
                    <div className="h-8 w-60 rounded-full bg-white/[0.04] border border-white/[0.06] animate-pulse" />
                    <div className="h-8 w-52 rounded-full bg-white/[0.04] border border-white/[0.06] animate-pulse" />
                  </>
                ) : (
                  (dynamicChips.length > 0
                    ? dynamicChips
                    : featuredPrompts.slice(0, 4).map((text) => ({
                        text,
                        isTrending: false,
                      }))
                  ).map((chip, idx) => (
                    <motion.button
                      key={chip.text}
                      type="button"
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: 0.4,
                        delay: idx * 0.06,
                        ease: [0.22, 1, 0.36, 1],
                      }}
                      onClick={() => {
                        setInput(chip.text);
                        textareaRef.current?.focus();
                      }}
                      className="px-3.5 py-1.5 rounded-full bg-white/[0.03] border border-white/[0.075] hover:bg-white/[0.07] hover:border-white/[0.16] text-[12px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer inline-flex items-center gap-1.5"
                    >
                      <span>{chip.text}</span>
                    </motion.button>
                  ))
                )}
              </div>
            </div>

            <div className="text-center text-[11.5px] text-[#52525b]">
              Resets fresh every midnight
            </div>
          </div>
        </div>
      ) : (
        /* ACTIVE GUIDED PLAN VIEW — Clear Step 1 -> Step 2 Flow */
        <div className="flex-1 flex flex-col min-h-0">
          <div className="flex-1 overflow-y-auto px-6 pt-8 pb-6">
            <div className="max-w-[820px] mx-auto space-y-7 pb-4">
              {/* Calm Milestone Banner when daily goal is reached */}
              {goalComplete && (
                <div className="rounded-xl bg-[#10b981]/[0.08] border border-[#10b981]/25 px-4 py-3 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2.5 text-[13px] text-[#d4d4d8]">
                    <CheckCircle2 className="w-4 h-4 text-[#34d399] shrink-0" />
                    <span>
                      <strong className="text-[#fafafa] font-semibold">
                        Daily goal complete
                      </strong>{" "}
                      ({solvedToday}/{dailyGoal} solved) — great consistency today.
                    </span>
                  </div>
                  <span className="font-mono text-[11.5px] text-[#34d399] shrink-0">
                    {streakDays}d streak
                  </span>
                </div>
              )}

              {dailySession.messages.map((msg) => {
                if (msg.role === "user") {
                  return (
                    <motion.div
                      key={msg.id}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="flex flex-col items-end gap-1"
                    >
                      <div className="max-w-[600px] rounded-2xl bg-[#16161b] border border-white/[0.09] px-4 py-3 text-[13.5px] leading-[21px] text-[#fafafa]">
                        {msg.content}
                      </div>
                      <span className="font-mono text-[10.5px] text-[#52525b] pr-1">
                        {formatMessageTime(msg.createdAt)}
                      </span>
                    </motion.div>
                  );
                }

                const detailsOpen = expandedDetailsId === msg.id;

                return (
                  <motion.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.24 }}
                    className="space-y-6"
                  >
                    {/* Quiet Context Summary — only shown when practice problems are attached */}
                    {msg.problems && msg.problems.length > 0 && (
                      <div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedDetailsId(detailsOpen ? null : msg.id)
                          }
                          className="w-full flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl bg-white/[0.025] border border-white/[0.07] hover:border-white/[0.14] transition-colors cursor-pointer"
                        >
                          <div className="flex items-center gap-2 text-[12px] text-[#a1a1aa] truncate">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#10b981] shrink-0" />
                            <span className="truncate">
                              Skipped your {analytics.totalSolvedCount} already-solved
                              problems · Tailored for {profile.handle}
                            </span>
                          </div>
                          <ChevronDown
                            className={`w-3.5 h-3.5 text-[#71717a] shrink-0 transition-transform ${
                              detailsOpen ? "rotate-180" : ""
                            }`}
                          />
                        </button>

                        <AnimatePresence>
                          {detailsOpen && (
                            <motion.div
                              initial={{ opacity: 0, height: 0 }}
                              animate={{ opacity: 1, height: "auto" }}
                              exit={{ opacity: 0, height: 0 }}
                              className="overflow-hidden"
                            >
                              <div className="mt-2 px-4 py-2.5 rounded-xl bg-[#0e0e11] border border-white/[0.06] text-[12px] text-[#71717a] flex flex-wrap gap-4">
                                <span>Rating: {profile.rating}</span>
                                <span>Goal: {settings.targetRating}</span>
                                <span>Language: {settings.preferredLanguage}</span>
                                <span>
                                  Style:{" "}
                                  {settings.learningFormat === "video"
                                    ? "Videos first"
                                    : settings.learningFormat === "docs"
                                      ? "Guides first"
                                      : "Videos & Guides"}
                                </span>
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    )}

                    {/* Plain Coach Explanation */}
                    <div className="pl-4 border-l-2 border-white/25 space-y-3">
                      <p className="text-[14.5px] leading-[24px] text-[#d4d4d8] whitespace-pre-line">
                        {formatRichMarkdown(msg.content)}
                      </p>

                      {msg.guidingQuestion && (
                        <button
                          type="button"
                          onClick={() => {
                            followUpRef.current?.focus();
                          }}
                          className="w-full text-left rounded-xl bg-white/[0.035] hover:bg-white/[0.06] border border-white/[0.09] px-3.5 py-2.5 transition-colors cursor-pointer"
                        >
                          <div className="text-[11px] font-medium uppercase tracking-wider text-[#71717a] mb-0.5">
                            Let&apos;s solve this together — reply below
                          </div>
                          <div className="text-[13px] text-[#fafafa] leading-[19px]">
                            {msg.guidingQuestion}
                          </div>
                        </button>
                      )}
                    </div>

                    {/* Code Block (shown when user asks for code or a code snippet helps) */}
                    {msg.codeBlock && <CoachCodeCard block={msg.codeBlock} />}

                    {/* Step 1: Watch or Read First */}
                    {msg.resources && msg.resources.length > 0 && (
                      <section className="space-y-2.5">
                        <h2 className="text-[12.5px] font-semibold text-[#a1a1aa]">
                          1. Watch or Read First
                        </h2>
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                          {msg.resources.map((res) => {
                            const isVideo = res.kind === "video";
                            return (
                              <a
                                key={res.id}
                                href={res.url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="group rounded-xl bg-[#0e0e12] border border-white/[0.08] hover:border-white/[0.2] p-4 flex flex-col justify-between gap-3 transition-colors"
                              >
                                <div className="flex items-center justify-between gap-2 text-[11.5px] text-[#a1a1aa]">
                                  <span className="inline-flex items-center gap-1.5 text-[#fafafa] font-medium">
                                    {isVideo ? (
                                      <PlayCircle className="w-4 h-4 text-[#38bdf8]" />
                                    ) : (
                                      <BookOpen className="w-4 h-4 text-[#10b981]" />
                                    )}
                                    <span>{res.source}</span>
                                    <span className="text-white/20">·</span>
                                    <span className="text-[#71717a] font-normal">
                                      {res.durationLabel.split("•")[0].trim()}
                                    </span>
                                  </span>
                                  <span className="text-[#a1a1aa] group-hover:text-white font-medium">
                                    {isVideo ? "Watch ↗" : "Read ↗"}
                                  </span>
                                </div>

                                <div className="space-y-1.5">
                                  <div className="text-[14px] font-medium text-[#fafafa]">
                                    {res.title}
                                  </div>
                                  {res.whyForYou && (
                                    <p className="text-[12px] leading-[17px] text-[#a1a1aa]">
                                      {res.whyForYou}
                                    </p>
                                  )}
                                </div>

                                <div>
                                  <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.07] text-[11px] text-[#a1a1aa]">
                                    {res.tag}
                                  </span>
                                </div>
                              </a>
                            );
                          })}
                        </div>
                      </section>
                    )}

                    {/* Step 2: Your Problems for Today */}
                    {msg.problems && msg.problems.length > 0 && (
                      <section className="space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            <h2 className="text-[12.5px] font-semibold text-[#a1a1aa]">
                              {msg.resources && msg.resources.length > 0
                                ? "2. Your Problems for Today"
                                : "Your Problems for Today"}
                            </h2>
                            <span className="px-2 py-0.5 rounded-md bg-white/[0.05] text-[11px] text-[#a1a1aa]">
                              {msg.problems.length}{" "}
                              {msg.problems.length === 1 ? "problem" : "problems"}
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={syncCodeforcesNow}
                            disabled={isSyncing}
                            className="inline-flex items-center gap-1.5 text-[12px] text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer disabled:opacity-50"
                          >
                            <RefreshCw
                              className={`w-3.5 h-3.5 ${
                                isSyncing ? "animate-spin" : ""
                              }`}
                            />
                            <span>Check my solves</span>
                          </button>
                        </div>

                        <div className="rounded-xl bg-[#0e0e12] border border-white/[0.08] divide-y divide-white/[0.06] overflow-hidden">
                          {msg.problems.map((prob, pIdx) => (
                            <GuidedProblemRow
                              key={prob.problemId}
                              problem={prob}
                              index={pIdx}
                              globalHideTags={settings.spoilerShield}
                              isSolved={solvedSet.has(prob.problemId)}
                              isSaved={isBookmarked(prob.problemId)}
                              wrongAttempts={
                                analytics.attemptedProblemMap[prob.problemId] ??
                                0
                              }
                              isSyncing={isSyncing}
                              onSync={syncCodeforcesNow}
                              onToggleBookmark={() =>
                                toggleBookmark({
                                  problemId: prob.problemId,
                                  name: prob.name,
                                  rating: prob.rating,
                                  tags: prob.tags,
                                  url: prob.url,
                                })
                              }
                              onAskDeeperHint={(p) =>
                                void sendPrompt(
                                  `Give me a clear non-spoiler hint for Codeforces ${p.problemId} (${p.name}) without giving away the code.`
                                )
                              }
                            />
                          ))}
                        </div>
                      </section>
                    )}
                  </motion.div>
                );
              })}

              {/* Friendly Loading State */}
              {isLoading && (
                <motion.div
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-xl bg-white/[0.03] border border-white/[0.08] text-[12.5px] text-[#d4d4d8]"
                >
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-[#fafafa]" />
                  <span>{THINKING_STEPS[thinkingIdx]}</span>
                </motion.div>
              )}

              <div ref={bottomRef} />
            </div>
          </div>

          {/* Sticky Bottom Follow-Up Box */}
          <div className="shrink-0 px-6 pb-4 pt-2 bg-gradient-to-t from-[#09090b] via-[#09090b] to-transparent">
            <form
              onSubmit={handleFormSubmit}
              className="max-w-[820px] mx-auto rounded-[18px] composer-shell px-4 py-3 space-y-2.5"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                {[
                  "Give me an easier problem",
                  "Explain this topic with a short video",
                ].map((q) => (
                  <button
                    key={q}
                    type="button"
                    onClick={() => void sendPrompt(q)}
                    className="px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] hover:border-white/20 text-[11.5px] text-[#a1a1aa] hover:text-white transition-colors cursor-pointer"
                  >
                    {q}
                  </button>
                ))}
              </div>

              <div className="flex items-center gap-3">
                <input
                  ref={followUpRef}
                  type="text"
                  value={input}
                  disabled={limitReached}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={
                    limitReached
                      ? `Daily limit reached (${dailyPromptLimit}/${dailyPromptLimit}) · Resets in ${timeRemainingLabel}`
                      : "Ask for 1 problem, code for a problem ID, a hint, or any CP question..."
                  }
                  className="flex-1 bg-transparent border-0 p-0 focus:ring-0 focus:outline-none text-[13.5px] text-[#fafafa] placeholder:text-[#52525b] disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={isLoading || !input.trim() || limitReached}
                  aria-label="Send message"
                  className="w-8 h-8 rounded-full btn-white flex items-center justify-center disabled:opacity-35 cursor-pointer shrink-0"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </AppShell>
  );
}
