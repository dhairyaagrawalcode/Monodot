"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  ExternalLink,
  Eye,
  FileText,
  Lightbulb,
  Loader2,
  Maximize2,
  Minimize2,
  Minus,
  PartyPopper,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Terminal,
  Timer,
  XCircle,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { MonodotCodeEditor } from "@/components/code-editor";
import { useMonodot } from "@/context/monodot-context";
import { PreferredLanguage } from "@/types/monodot";

const CODE_STORAGE_KEY = "monodot_saved_code_v1";
const LANG_STORAGE_KEY = "monodot_saved_lang_v1";
const NOTES_STORAGE_KEY = "monodot_problem_notes_v1";

const STARTER_TEMPLATES: Record<PreferredLanguage, string> = {
  "C++20": `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);



    return 0;
}
`,
  "Python 3": `import sys
input = sys.stdin.readline


`,
  Java: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));



    }
}
`,
  Rust: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();



}
`,
};

interface ProblemMeta {
  problemId: string;
  contestId: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
  url: string;
  submitUrl: string;
}

interface StatementData {
  problemId: string;
  name: string;
  timeLimit: string;
  memoryLimit: string;
  statement: string[];
  inputSpec: string;
  outputSpec: string;
  samples: { input: string; output: string; note?: string }[];
  source: "curated" | "dataset" | "user-paste" | "ai-summary";
}

interface VerdictInfo {
  verdict: string;
  isAccepted: boolean;
  isTesting: boolean;
  passedTestCount: number;
  runtimeMs: number;
  memoryKb: number;
  language: string;
  submissionUrl: string;
}

interface OptimizeReview {
  currentComplexity: string;
  optimizedComplexity: string;
  verdict: "Already optimal" | "Can be cleaner" | "Major speedup possible";
  summary: string;
  improvements: string[];
  optimizedCode: string;
}

function firePartyPopper() {
  const colors = ["#10b981", "#34d399", "#38bdf8", "#fbbf24", "#fb7185", "#fafafa"];
  confetti({
    particleCount: 75,
    angle: 60,
    spread: 62,
    origin: { x: 0.05, y: 0.85 },
    colors,
  });
  confetti({
    particleCount: 75,
    angle: 120,
    spread: 62,
    origin: { x: 0.95, y: 0.85 },
    colors,
  });
  window.setTimeout(() => {
    confetti({
      particleCount: 90,
      spread: 95,
      origin: { x: 0.5, y: 0.52 },
      colors,
    });
  }, 220);
}

function formatStopwatch(totalSeconds: number) {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

function formatMemory(kb?: number): string {
  if (!kb || kb <= 0) return "0 KB";
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
  return `${kb} KB`;
}

function formatVerdictLabel(v: string): string {
  switch (v) {
    case "OK":
      return "Accepted";
    case "WRONG_ANSWER":
      return "Wrong Answer";
    case "TIME_LIMIT_EXCEEDED":
      return "Time Limit Exceeded";
    case "MEMORY_LIMIT_EXCEEDED":
      return "Memory Limit Exceeded";
    case "RUNTIME_ERROR":
      return "Runtime Error";
    case "COMPILATION_ERROR":
      return "Compilation Error";
    case "TESTING":
      return "Judging on Codeforces...";
    default:
      return v.replace(/_/g, " ");
  }
}

function buildHints(tags: string[]): [string, string, string] {
  const norm = tags.map((t) => t.toLowerCase());
  if (norm.some((t) => t.includes("dp"))) {
    return [
      "Trace the smallest cases (n = 1, 2, 3) by hand and see what past state determines the next decision.",
      "Define a compact DP state so overlapping subproblems are computed once.",
      "Double-check base cases, array bounds, and 64-bit integer overflow before submitting.",
    ];
  }
  if (norm.some((t) => t.includes("binary search"))) {
    return [
      "Ask: if someone gives me a candidate answer X, can I check in O(N) whether X is achievable?",
      "Confirm the check function is monotonic, then binary search over the answer range.",
      "Watch for off-by-one loop bounds and 64-bit overflow in `mid` or multiplication.",
    ];
  }
  if (norm.some((t) => t.includes("greedy") || t.includes("sort"))) {
    return [
      "Look at the extreme elements first (smallest, largest, or earliest) and check if a local choice is always safe.",
      "Sorting the input often reveals a clean one-pass greedy structure.",
      "Test your greedy rule on a tiny counter-example with equal values before coding.",
    ];
  }
  return [
    "Check the constraints first — max N tells you whether O(N), O(N log N), or O(N²) is expected.",
    "Work through one sample test case step by step to spot the invariant or pattern.",
    "Before submitting, check edge cases: minimum N, all equal elements, 64-bit sums, and multi-test resets.",
  ];
}

function SolveWorkspaceInner() {
  const router = useRouter();
  const params = useParams<{ problemId: string }>();
  const searchParams = useSearchParams();
  const {
    profile,
    analytics,
    settings,
    isBookmarked,
    toggleBookmark,
    syncCodeforcesNow,
    dailyPromptsUsed,
    dailyPromptLimit,
    recordDailyPromptUsed,
    timeRemainingLabel,
  } = useMonodot();
  const aiLimitReached = dailyPromptsUsed >= dailyPromptLimit;

  const rawId = String(params?.problemId || "").toUpperCase();
  const parsedMatch = rawId.match(/^(\d{1,5})([A-Z]\d?)$/);
  const fallbackContestId = parsedMatch ? Number(parsedMatch[1]) : 0;
  const fallbackIndex = parsedMatch ? parsedMatch[2] : "A";
  const queryName = searchParams.get("name") || "";

  const [meta, setMeta] = useState<ProblemMeta>({
    problemId: rawId,
    contestId: fallbackContestId,
    index: fallbackIndex,
    name: queryName || `Codeforces ${rawId}`,
    rating: Number(searchParams.get("rating") || "0") || undefined,
    tags: [],
    url: `https://codeforces.com/contest/${fallbackContestId}/problem/${fallbackIndex}`,
    submitUrl: `https://codeforces.com/contest/${fallbackContestId}/submit?problemIndex=${fallbackIndex}`,
  });

  const [statement, setStatement] = useState<StatementData | null>(null);
  const [loadingStatement, setLoadingStatement] = useState(true);
  const [leftTab, setLeftTab] = useState<"description" | "hints" | "notes">(
    "description"
  );

  const [language, setLanguage] = useState<PreferredLanguage>(
    settings.preferredLanguage || "C++20"
  );
  const [fontSize, setFontSize] = useState(13);
  const [code, setCode] = useState("");
  const [notes, setNotes] = useState("");
  const [tagsRevealed, setTagsRevealed] = useState(false);
  const [hintLevel, setHintLevel] = useState(1);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedSampleIdx, setCopiedSampleIdx] = useState<number | null>(null);

  // Bottom IDE drawer
  const [consoleOpen, setConsoleOpen] = useState(false);
  const [consoleExpanded, setConsoleExpanded] = useState(false);
  const [consoleTab, setConsoleTab] = useState<"samples" | "verdict" | "review">(
    "samples"
  );

  // Live submission & verdict state
  const [watchingVerdict, setWatchingVerdict] = useState(false);
  const [verdictInfo, setVerdictInfo] = useState<VerdictInfo | null>(null);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);
  const [celebrated, setCelebrated] = useState(false);
  const pollTimerRef = useRef<number | null>(null);

  // Optimize It state
  const [optimizing, setOptimizing] = useState(false);
  const [optimizeError, setOptimizeError] = useState<string | null>(null);
  const [review, setReview] = useState<OptimizeReview | null>(null);
  const [copiedOpt, setCopiedOpt] = useState(false);

  // Paste Statement state (for brand-new CF problems not yet in Supabase)
  const [pasteText, setPasteText] = useState("");
  const [savingPaste, setSavingPaste] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);

  const handleSavePastedStatement = async () => {
    if (!pasteText.trim() || savingPaste) return;
    setSavingPaste(true);
    setPasteError(null);
    try {
      const res = await fetch("/api/cf/statement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId: meta.problemId,
          name: meta.name,
          rawText: pasteText,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not parse statement.");
      setStatement(data as StatementData);
      setPasteText("");
    } catch (err) {
      setPasteError(
        err instanceof Error ? err.message : "Could not save statement."
      );
    } finally {
      setSavingPaste(false);
    }
  };

  const alreadySolved = useMemo(
    () => (analytics.solvedProblemIds ?? []).includes(rawId),
    [analytics.solvedProblemIds, rawId]
  );

  // Load real problem metadata & full problem statement in parallel
  useEffect(() => {
    if (!rawId) return;
    let active = true;
    setLoadingStatement(true);

    fetch(`/api/cf/problem?problemId=${encodeURIComponent(rawId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data?.problemId) {
          setMeta((prev) => ({
            ...prev,
            ...data,
            name:
              data.name && !data.name.startsWith("Codeforces ")
                ? data.name
                : prev.name,
            rating: data.rating ?? prev.rating,
          }));
        }
      })
      .catch(() => {});

    fetch(
      `/api/cf/statement?problemId=${encodeURIComponent(rawId)}&name=${encodeURIComponent(
        queryName
      )}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && !data.unavailable && Array.isArray(data.statement)) {
          setStatement(data as StatementData);
        } else if (active) {
          setStatement(null);
        }
      })
      .catch(() => {
        if (active) setStatement(null);
      })
      .finally(() => {
        if (active) setLoadingStatement(false);
      });

    return () => {
      active = false;
    };
  }, [rawId, queryName]);

  // Load saved language, code (or auto-insert starter template), and notes
  useEffect(() => {
    if (!rawId) return;
    try {
      const langRaw = localStorage.getItem(LANG_STORAGE_KEY);
      const langMap = langRaw
        ? (JSON.parse(langRaw) as Record<string, PreferredLanguage>)
        : {};
      const resolvedLang: PreferredLanguage =
        langMap[rawId] || settings.preferredLanguage || "C++20";
      setLanguage(resolvedLang);

      const codeRaw = localStorage.getItem(CODE_STORAGE_KEY);
      const map = codeRaw ? (JSON.parse(codeRaw) as Record<string, string>) : {};
      if (map[rawId] && map[rawId].trim().length > 0) {
        setCode(map[rawId]);
      } else {
        setCode(STARTER_TEMPLATES[resolvedLang]);
      }

      const notesRaw = localStorage.getItem(NOTES_STORAGE_KEY);
      if (notesRaw) {
        const nMap = JSON.parse(notesRaw) as Record<string, string>;
        if (nMap[rawId]) setNotes(nMap[rawId]);
      }
    } catch {
      setCode(STARTER_TEMPLATES[settings.preferredLanguage || "C++20"]);
    }
  }, [rawId, settings.preferredLanguage]);

  // Stopwatch
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Cleanup verdict poller
  useEffect(() => {
    return () => {
      if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    };
  }, []);

  const handleCodeChange = (next: string) => {
    setCode(next);
    try {
      const raw = localStorage.getItem(CODE_STORAGE_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
      map[rawId] = next;
      localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(map));
    } catch {}
  };

  const handleLanguageChange = (nextLang: PreferredLanguage) => {
    const wasDefaultTemplate = Object.values(STARTER_TEMPLATES).some(
      (tpl) => tpl.trim() === code.trim()
    );
    setLanguage(nextLang);
    try {
      const raw = localStorage.getItem(LANG_STORAGE_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, PreferredLanguage>) : {};
      map[rawId] = nextLang;
      localStorage.setItem(LANG_STORAGE_KEY, JSON.stringify(map));
    } catch {}
    if (!code.trim() || wasDefaultTemplate) {
      handleCodeChange(STARTER_TEMPLATES[nextLang]);
    }
  };

  const handleNotesChange = (next: string) => {
    setNotes(next);
    try {
      const raw = localStorage.getItem(NOTES_STORAGE_KEY);
      const map = raw ? (JSON.parse(raw) as Record<string, string>) : {};
      map[rawId] = next;
      localStorage.setItem(NOTES_STORAGE_KEY, JSON.stringify(map));
    } catch {}
  };

  const stopWatching = useCallback(() => {
    if (pollTimerRef.current) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
    setWatchingVerdict(false);
  }, []);

  const checkVerdictOnce = useCallback(
    async (afterEpoch: number) => {
      if (!profile.handle || !rawId) return;
      try {
        const res = await fetch(
          `/api/cf/verdict?handle=${encodeURIComponent(
            profile.handle
          )}&problemId=${encodeURIComponent(rawId)}&after=${afterEpoch}`,
          { cache: "no-store" }
        );
        const data = await res.json();
        if (!data?.found) return;

        const info: VerdictInfo = {
          verdict: data.verdict,
          isAccepted: Boolean(data.isAccepted),
          isTesting: Boolean(data.isTesting),
          passedTestCount: data.passedTestCount ?? 0,
          runtimeMs: data.runtimeMs ?? 0,
          memoryKb: data.memoryKb ?? 0,
          language: data.language ?? "",
          submissionUrl: data.submissionUrl ?? meta.url,
        };
        setVerdictInfo(info);
        setConsoleOpen(true);
        setConsoleTab("verdict");

        if (!info.isTesting) {
          stopWatching();
          setSubmitBanner(null);
          if (info.isAccepted) {
            setTimerRunning(false);
            setCelebrated(true);
            firePartyPopper();
            void syncCodeforcesNow();
          }
        }
      } catch {}
    },
    [profile.handle, rawId, meta.url, stopWatching, syncCodeforcesNow]
  );

  const handleSubmitToCF = async () => {
    if (code.trim()) {
      try {
        await navigator.clipboard.writeText(code);
      } catch {}
    }

    window.open(meta.submitUrl, "_blank", "noopener,noreferrer");
    const startedAtSec = Math.floor(Date.now() / 1000);
    setVerdictInfo(null);
    setCelebrated(false);
    setWatchingVerdict(true);
    setConsoleOpen(true);
    setConsoleTab("verdict");
    setSubmitBanner(
      "Code copied & Codeforces Submit opened — paste and submit there. Watching live for your verdict..."
    );

    if (pollTimerRef.current) window.clearInterval(pollTimerRef.current);
    let ticks = 0;
    pollTimerRef.current = window.setInterval(() => {
      ticks++;
      if (ticks > 30) {
        stopWatching();
        setSubmitBanner(
          "Stopped auto-watching after 2 min. Click Check Verdict whenever you submit."
        );
        return;
      }
      void checkVerdictOnce(startedAtSec);
    }, 4000);
  };

  const handleManualCheckVerdict = async () => {
    setWatchingVerdict(true);
    setConsoleOpen(true);
    setConsoleTab("verdict");
    await checkVerdictOnce(0);
    setWatchingVerdict(false);
  };

  const handleOptimize = async () => {
    if (!code.trim() || optimizing) return;
    if (aiLimitReached) {
      setConsoleOpen(true);
      setConsoleTab("review");
      setOptimizeError(
        `Daily AI limit reached (${dailyPromptLimit}/${dailyPromptLimit} prompts used today). Resets in ${timeRemainingLabel}.`
      );
      return;
    }
    recordDailyPromptUsed();
    setOptimizing(true);
    setOptimizeError(null);
    setReview(null);
    setConsoleOpen(true);
    setConsoleTab("review");
    try {
      const res = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId: meta.problemId,
          problemName: meta.name,
          rating: meta.rating,
          tags: meta.tags,
          language,
          code,
          runtimeMs: verdictInfo?.runtimeMs,
          memoryKb: verdictInfo?.memoryKb,
          handle: profile.handle,
          userRating: profile.rating,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not optimize code.");
      setReview(data as OptimizeReview);
    } catch (err) {
      setOptimizeError(
        err instanceof Error ? err.message : "Optimization failed."
      );
    } finally {
      setOptimizing(false);
    }
  };

  const showTags =
    !settings.spoilerShield || alreadySolved || tagsRevealed || celebrated;
  const hints = useMemo(() => buildHints(meta.tags), [meta.tags]);
  const hintTitles = ["1. Where to start", "2. Key idea", "3. Watch out for"];
  const saved = isBookmarked(meta.problemId);

  const fromParam = searchParams.get("from") || "";
  const backLabel =
    fromParam === "roadmap"
      ? "Roadmap"
      : fromParam === "bookmarks"
        ? "Bookmarks"
        : fromParam === "solved"
          ? "Solved"
          : fromParam === "coach"
            ? "Today"
            : "Back";
  const backFallbackHref =
    fromParam === "roadmap"
      ? "/roadmap"
      : fromParam === "bookmarks"
        ? "/upsolve"
        : fromParam === "solved"
          ? "/solved"
          : "/coach";

  const handleGoBack = () => {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push(backFallbackHref);
    }
  };

  const topBarLeft = (
    <div className="flex items-center gap-2.5 min-w-0">
      <button
        type="button"
        onClick={handleGoBack}
        className="inline-flex items-center gap-1.5 text-[12.5px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors shrink-0 cursor-pointer"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>{backLabel}</span>
      </button>
      <span className="text-white/15">·</span>
      <span className="text-[14px] font-semibold text-[#fafafa] truncate">
        {meta.name}
      </span>
      <span className="font-mono text-[11.5px] text-[#71717a] shrink-0">
        {meta.problemId}
      </span>
      {(alreadySolved || celebrated) && (
        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#10b981]/15 border border-[#10b981]/30 text-[11px] font-medium text-[#34d399] shrink-0">
          <CheckCircle2 className="w-3 h-3" />
          <span>Accepted</span>
        </span>
      )}
    </div>
  );

  const topBarRight = (
    <div className="flex items-center gap-2">
      <div className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] font-mono text-[12px] text-[#e4e4e7] tabular-nums">
        <Timer className="w-3.5 h-3.5 text-[#a1a1aa]" />
        <span>{formatStopwatch(elapsedSec)}</span>
        <button
          type="button"
          onClick={() => setTimerRunning((r) => !r)}
          aria-label={timerRunning ? "Pause timer" : "Start timer"}
          className="ml-1 text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
        >
          {timerRunning ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
        </button>
        {elapsedSec > 0 && (
          <button
            type="button"
            onClick={() => {
              setTimerRunning(false);
              setElapsedSec(0);
            }}
            aria-label="Reset timer"
            className="text-[#71717a] hover:text-[#fafafa] cursor-pointer"
          >
            <RotateCcw className="w-3 h-3" />
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={() =>
          toggleBookmark({
            problemId: meta.problemId,
            name: meta.name,
            rating: meta.rating,
            tags: meta.tags,
            url: meta.url,
          })
        }
        className={`w-8 h-8 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
          saved
            ? "bg-white/[0.1] border-white/[0.22] text-[#fafafa]"
            : "bg-white/[0.03] border-white/[0.08] text-[#71717a] hover:text-[#fafafa]"
        }`}
        title={saved ? "Remove bookmark" : "Bookmark problem"}
      >
        <Bookmark className={`w-3.5 h-3.5 ${saved ? "fill-current" : ""}`} />
      </button>
    </div>
  );

  return (
    <AppShell topBarLeft={topBarLeft} topBarRight={topBarRight}>
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
        {/* ================================================================
            LEFT PANE: Full Inline Problem Statement + Hints + Scratchpad
        ================================================================ */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-white/[0.07] flex flex-col min-h-0 bg-[#08080b]">
          {/* Left Pane Tabs */}
          <div className="shrink-0 h-11 px-4 border-b border-white/[0.065] flex items-center justify-between gap-2 bg-[#0b0b0f]">
            <div className="flex items-center gap-1">
              {(
                [
                  { id: "description", label: "Description", icon: BookOpen },
                  { id: "hints", label: `Hints (${hintLevel}/3)`, icon: Lightbulb },
                  { id: "notes", label: "Notes", icon: FileText },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = leftTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setLeftTab(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-medium transition-colors cursor-pointer ${
                      active
                        ? "bg-white/[0.09] text-[#fafafa]"
                        : "text-[#71717a] hover:text-[#d4d4d8]"
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <a
              href={meta.url}
              target="_blank"
              rel="noopener noreferrer"
              title="Open official Codeforces statement"
              className="inline-flex items-center gap-1 text-[11.5px] text-[#71717a] hover:text-[#fafafa] transition-colors"
            >
              <span>CF</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          {/* Left Pane Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-5">
            {leftTab === "description" && (
              <>
                {/* Problem Header */}
                <div className="space-y-2.5 pb-4 border-b border-white/[0.065]">
                  <div className="flex flex-wrap items-center gap-2">
                    <h1 className="text-[20px] font-semibold text-[#fafafa] tracking-[-0.02em]">
                      {meta.name}
                    </h1>
                    <span className="font-mono text-[12px] px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[#a1a1aa]">
                      {meta.problemId}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 text-[11.5px]">
                    {meta.rating && (
                      <span className="px-2 py-0.5 rounded-md bg-white/[0.06] border border-white/[0.09] font-mono text-[#e4e4e7]">
                        Rating {meta.rating}
                      </span>
                    )}
                    {statement && (
                      <span className="px-2 py-0.5 rounded-md bg-white/[0.03] border border-white/[0.07] font-mono text-[#a1a1aa]">
                        {statement.timeLimit} · {statement.memoryLimit}
                      </span>
                    )}
                    {meta.contestId > 0 && (
                      <span className="font-mono text-[#71717a]">
                        Contest #{meta.contestId} · {meta.index}
                      </span>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
                    {showTags ? (
                      meta.tags.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded bg-white/[0.03] border border-white/[0.07] text-[11px] text-[#a1a1aa]"
                        >
                          {t}
                        </span>
                      ))
                    ) : (
                      <button
                        type="button"
                        onClick={() => setTagsRevealed(true)}
                        className="inline-flex items-center gap-1.5 text-[11.5px] text-[#71717a] hover:text-[#fafafa] cursor-pointer"
                      >
                        <Eye className="w-3 h-3" />
                        <span>Show tags</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Inline Problem Statement */}
                {loadingStatement ? (
                  <div className="space-y-3 animate-pulse">
                    <div className="h-3.5 w-full rounded bg-white/[0.06]" />
                    <div className="h-3.5 w-11/12 rounded bg-white/[0.06]" />
                    <div className="h-3.5 w-4/5 rounded bg-white/[0.06]" />
                    <div className="h-24 w-full rounded-xl bg-white/[0.04] mt-4" />
                  </div>
                ) : statement ? (
                  <div className="space-y-5">
                    <div className="space-y-3 text-[13.5px] leading-[22px] text-[#d4d4d8]">
                      {statement.statement.map((para, i) => (
                        <p key={i}>{para}</p>
                      ))}
                    </div>

                    {statement.inputSpec && (
                      <div className="space-y-1.5">
                        <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#fafafa]">
                          Input
                        </h3>
                        <p className="text-[13px] leading-[20px] text-[#a1a1aa]">
                          {statement.inputSpec}
                        </p>
                      </div>
                    )}

                    {statement.outputSpec && (
                      <div className="space-y-1.5">
                        <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#fafafa]">
                          Output
                        </h3>
                        <p className="text-[13px] leading-[20px] text-[#a1a1aa]">
                          {statement.outputSpec}
                        </p>
                      </div>
                    )}

                    {/* Sample Test Cases */}
                    {statement.samples.length > 0 && (
                      <div className="space-y-3">
                        <h3 className="text-[12px] font-semibold uppercase tracking-wider text-[#fafafa]">
                          Examples
                        </h3>
                        {statement.samples.map((s, idx) => (
                          <div
                            key={idx}
                            className="rounded-xl bg-[#0e0e12] border border-white/[0.08] overflow-hidden"
                          >
                            <div className="px-3.5 py-2 border-b border-white/[0.06] flex items-center justify-between bg-[#0b0b0f]">
                              <span className="font-mono text-[11px] text-[#a1a1aa]">
                                Example {idx + 1}
                              </span>
                              <button
                                type="button"
                                onClick={() => {
                                  void navigator.clipboard.writeText(s.input);
                                  setCopiedSampleIdx(idx);
                                  setTimeout(() => setCopiedSampleIdx(null), 1500);
                                }}
                                className="inline-flex items-center gap-1 text-[11px] text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
                              >
                                {copiedSampleIdx === idx ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#34d399]" />
                                    <span className="text-[#34d399]">Copied</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copy Input</span>
                                  </>
                                )}
                              </button>
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 divide-y sm:divide-y-0 sm:divide-x divide-white/[0.06]">
                              <div className="p-3">
                                <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717a] mb-1">
                                  Input
                                </div>
                                <pre className="font-mono text-[12px] leading-[18px] text-[#e4e4e7] whitespace-pre-wrap">
                                  {s.input}
                                </pre>
                              </div>
                              <div className="p-3">
                                <div className="font-mono text-[10px] uppercase tracking-wider text-[#71717a] mb-1">
                                  Output
                                </div>
                                <pre className="font-mono text-[12px] leading-[18px] text-[#34d399] whitespace-pre-wrap">
                                  {s.output}
                                </pre>
                              </div>
                            </div>
                            {s.note && (
                              <div className="px-3.5 py-2.5 border-t border-white/[0.06] text-[12px] text-[#a1a1aa] bg-white/[0.015]">
                                <strong className="text-[#d4d4d8] font-medium">
                                  Note:{" "}
                                </strong>
                                {s.note}
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="pt-2 flex items-center justify-between text-[11.5px] text-[#71717a] border-t border-white/[0.06]">
                      <span>
                        {statement.source === "ai-summary"
                          ? "AI-formatted summary — verify exact edge cases on CF"
                          : "Curated problem statement"}
                      </span>
                      <a
                        href={meta.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#d4d4d8] hover:text-white"
                      >
                        <span>Open on CF</span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    </div>
                  </div>
                ) : (
                  <div className="rounded-xl bg-[#0e0e12] border border-white/[0.08] p-4 space-y-4">
                    <div className="space-y-2.5">
                      <p className="text-[13px] leading-[20px] text-[#a1a1aa]">
                        This statement isn&apos;t in the shared database yet. Open it on Codeforces — or copy &amp; paste the problem text below once to save it for you and the AI Coach.
                      </p>
                      <a
                        href={meta.url}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (elapsedSec === 0) setTimerRunning(true);
                        }}
                        className="w-full py-2.5 px-4 rounded-xl btn-white text-[12.5px] font-semibold flex items-center justify-center gap-1.5"
                      >
                        <span>Open Full Statement on Codeforces</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                    </div>

                    <div className="pt-3 border-t border-white/[0.07] space-y-2">
                      <label className="block text-[11.5px] font-medium text-[#d4d4d8]">
                        Paste statement from Codeforces (auto-parses &amp; caches)
                      </label>
                      <textarea
                        rows={5}
                        value={pasteText}
                        onChange={(e) => setPasteText(e.target.value)}
                        placeholder="Select and copy the problem statement + samples on Codeforces, then paste here..."
                        className="w-full rounded-xl bg-[#09090c] border border-white/[0.09] focus:border-white/25 p-3 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none resize-y"
                      />
                      {pasteError && (
                        <p className="text-[12px] text-[#fb7185]">{pasteError}</p>
                      )}
                      <button
                        type="button"
                        onClick={() => void handleSavePastedStatement()}
                        disabled={savingPaste || pasteText.trim().length < 20}
                        className="w-full py-2 px-3 rounded-xl bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-[12px] font-medium text-[#fafafa] transition-colors cursor-pointer disabled:opacity-40"
                      >
                        {savingPaste
                          ? "Parsing & saving..."
                          : "Parse & Save Statement"}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {leftTab === "hints" && (
              <div className="space-y-3">
                <div className="text-[12.5px] text-[#a1a1aa]">
                  Progressive non-spoiler hints for{" "}
                  <strong className="text-[#fafafa]">{meta.name}</strong>:
                </div>
                {hints.slice(0, hintLevel).map((h, i) => (
                  <div
                    key={i}
                    className="rounded-xl bg-[#0e0e12] border border-white/[0.08] p-4"
                  >
                    <div className="text-[12px] font-semibold text-[#fafafa] mb-1">
                      {hintTitles[i]}
                    </div>
                    <p className="text-[13px] leading-[20px] text-[#a1a1aa]">{h}</p>
                  </div>
                ))}
                {hintLevel < 3 && (
                  <button
                    type="button"
                    onClick={() => setHintLevel((l) => Math.min(3, l + 1))}
                    className="w-full py-2.5 px-4 rounded-xl bg-white/[0.06] hover:bg-white/[0.1] border border-white/[0.1] text-[12.5px] font-medium text-[#fafafa] cursor-pointer"
                  >
                    Reveal Hint {hintLevel + 1} of 3
                  </button>
                )}
              </div>
            )}

            {leftTab === "notes" && (
              <div className="space-y-2 h-full flex flex-col">
                <div className="flex items-center justify-between text-[12px] text-[#71717a]">
                  <span>Personal scratchpad &amp; dry-run notes</span>
                  <span className="font-mono text-[10.5px]">Auto-saved</span>
                </div>
                <textarea
                  value={notes}
                  onChange={(e) => handleNotesChange(e.target.value)}
                  rows={16}
                  placeholder="Jot down observations, edge cases, complexity math, or custom test cases..."
                  className="flex-1 w-full rounded-xl bg-[#0e0e12] border border-white/[0.08] focus:border-white/25 p-3.5 font-mono text-[12.5px] leading-[20px] text-[#e4e4e7] placeholder:text-[#52525b] focus:outline-none resize-none"
                />
              </div>
            )}
          </div>
        </div>

        {/* ================================================================
            RIGHT PANE: Full-Height CodeMirror 6 IDE + Console + Party Popper
        ================================================================ */}
        <div className="lg:col-span-7 flex flex-col min-h-0 bg-[#09090c]">
          {/* IDE Top Toolbar */}
          <div className="shrink-0 h-11 px-4 border-b border-white/[0.065] bg-[#0b0b0f] flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <div className="relative inline-flex items-center">
                <select
                  data-custom-chevron="true"
                  value={language}
                  onChange={(e) =>
                    handleLanguageChange(e.target.value as PreferredLanguage)
                  }
                  aria-label="Language"
                  className="appearance-none rounded-lg bg-[#141418] border border-white/[0.1] hover:border-white/[0.2] pl-3 pr-8 py-1 text-[12px] text-[#fafafa] focus:outline-none cursor-pointer transition-colors"
                >
                  <option value="C++20">C++20</option>
                  <option value="Python 3">Python 3</option>
                  <option value="Java">Java</option>
                  <option value="Rust">Rust</option>
                </select>
                <ChevronDown className="w-3.5 h-3.5 text-[#a1a1aa] pointer-events-none absolute right-2.5" />
              </div>

              <button
                type="button"
                onClick={() => handleCodeChange(STARTER_TEMPLATES[language])}
                className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11.5px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
              >
                Reset Template
              </button>
            </div>

            <div className="flex items-center gap-2">
              {/* Font size stepper */}
              <div className="hidden sm:inline-flex items-center rounded-lg bg-white/[0.03] border border-white/[0.08] overflow-hidden">
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.max(11, s - 1))}
                  aria-label="Decrease font size"
                  className="px-2 py-1 text-[#a1a1aa] hover:text-[#fafafa] hover:bg-white/[0.06] cursor-pointer"
                >
                  <Minus className="w-3 h-3" />
                </button>
                <span className="px-1.5 font-mono text-[10.5px] text-[#a1a1aa] tabular-nums">
                  {fontSize}px
                </span>
                <button
                  type="button"
                  onClick={() => setFontSize((s) => Math.min(18, s + 1))}
                  aria-label="Increase font size"
                  className="px-2 py-1 text-[#a1a1aa] hover:text-[#fafafa] hover:bg-white/[0.06] cursor-pointer"
                >
                  <Plus className="w-3 h-3" />
                </button>
              </div>

              <span className="hidden md:inline font-mono text-[11px] text-[#52525b]">
                {code.split("\n").length} lines · Auto-saved
              </span>

              <button
                type="button"
                onClick={() => {
                  if (!code.trim()) return;
                  void navigator.clipboard.writeText(code);
                  setCopiedCode(true);
                  setTimeout(() => setCopiedCode(false), 1500);
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11.5px] text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3 h-3 text-[#34d399]" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3 h-3" />
                    <span>Copy</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Full-Height CodeMirror 6 Editor */}
          <div className="flex-1 min-h-0 overflow-hidden">
            <MonodotCodeEditor
              value={code}
              language={language}
              onChange={handleCodeChange}
              height="100%"
              fontSize={fontSize}
              placeholder={`Write your ${language} solution for ${meta.problemId} here...`}
            />
          </div>

          {/* Collapsible Bottom Console Drawer (Samples / Verdict / AI Review) */}
          {consoleOpen && (
            <div
              className={`shrink-0 border-t border-white/[0.08] bg-[#0b0b0f] flex flex-col overflow-hidden transition-[height,max-height] duration-200 ${
                consoleExpanded
                  ? "h-[72%] min-h-[380px]"
                  : consoleTab === "review" && review
                    ? "h-[54%] min-h-[340px]"
                    : "max-h-[280px]"
              }`}
            >
              <div className="px-4 py-2 border-b border-white/[0.06] flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1">
                  {(
                    [
                      { id: "verdict", label: "Verdict" },
                      { id: "samples", label: "Sample Cases" },
                      { id: "review", label: "AI Optimize" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setConsoleTab(t.id)}
                      className={`px-2.5 py-1 rounded-md text-[11.5px] font-medium cursor-pointer transition-colors ${
                        consoleTab === t.id
                          ? "bg-white/[0.09] text-[#fafafa]"
                          : "text-[#71717a] hover:text-[#d4d4d8]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setConsoleExpanded((v) => !v)}
                    title={consoleExpanded ? "Restore console size" : "Expand console"}
                    aria-label={consoleExpanded ? "Restore console size" : "Expand console"}
                    className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-[11px] text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.06] transition-colors cursor-pointer"
                  >
                    {consoleExpanded ? (
                      <>
                        <Minimize2 className="w-3.5 h-3.5" />
                        <span>Restore</span>
                      </>
                    ) : (
                      <>
                        <Maximize2 className="w-3.5 h-3.5" />
                        <span>Expand</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setConsoleOpen(false);
                      setConsoleExpanded(false);
                    }}
                    aria-label="Collapse console"
                    className="text-[#71717a] hover:text-[#fafafa] p-1 cursor-pointer"
                  >
                    <ChevronDown className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-4 space-y-3">
                {consoleTab === "verdict" && (
                  <>
                    {celebrated && verdictInfo?.isAccepted ? (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="rounded-xl bg-[#10b981]/[0.1] border border-[#10b981]/35 p-3.5 flex flex-wrap items-center justify-between gap-3"
                      >
                        <div className="flex items-center gap-3">
                          <div className="w-9 h-9 rounded-lg bg-[#10b981]/20 border border-[#10b981]/35 flex items-center justify-center">
                            <PartyPopper className="w-4 h-4 text-[#34d399]" />
                          </div>
                          <div>
                            <div className="text-[14px] font-semibold text-[#fafafa]">
                              Accepted on Codeforces!
                            </div>
                            <div className="font-mono text-[11.5px] text-[#a1a1aa]">
                              {verdictInfo.runtimeMs}ms ·{" "}
                              {formatMemory(verdictInfo.memoryKb)} ·{" "}
                              {verdictInfo.language || language}
                            </div>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => firePartyPopper()}
                            className="px-3 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.12] text-[12px] text-[#fafafa] cursor-pointer"
                          >
                            🎉 Replay
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleOptimize()}
                            className="px-3 py-1 rounded-full btn-white text-[12px] font-semibold cursor-pointer"
                          >
                            Optimize It
                          </button>
                        </div>
                      </motion.div>
                    ) : verdictInfo && !verdictInfo.isTesting ? (
                      <div className="rounded-xl bg-[#f43f5e]/10 border border-[#f43f5e]/30 px-4 py-3 flex items-center justify-between gap-2 text-[12.5px]">
                        <div className="flex items-center gap-2 text-[#fb7185] font-medium">
                          <XCircle className="w-4 h-4 shrink-0" />
                          <span>
                            {formatVerdictLabel(verdictInfo.verdict)} (passed{" "}
                            {verdictInfo.passedTestCount} tests)
                          </span>
                        </div>
                        <a
                          href={verdictInfo.submissionUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-[12px] text-[#fafafa] hover:underline inline-flex items-center gap-1"
                        >
                          <span>Inspect on CF</span>
                          <ExternalLink className="w-3 h-3" />
                        </a>
                      </div>
                    ) : submitBanner ? (
                      <div className="rounded-xl bg-white/[0.03] border border-white/[0.09] px-4 py-3 flex items-center justify-between gap-3 text-[12.5px] text-[#d4d4d8]">
                        <div className="flex items-center gap-2">
                          {watchingVerdict && (
                            <Loader2 className="w-3.5 h-3.5 animate-spin text-[#34d399] shrink-0" />
                          )}
                          <span>{submitBanner}</span>
                        </div>
                        {watchingVerdict && (
                          <button
                            type="button"
                            onClick={stopWatching}
                            className="text-[11.5px] text-[#71717a] hover:text-[#fafafa] cursor-pointer"
                          >
                            Stop
                          </button>
                        )}
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-[#71717a]">
                        Click <strong className="text-[#fafafa]">Submit</strong> to copy your code, open Codeforces Submit, and watch for your live verdict + party popper celebration.
                      </p>
                    )}
                  </>
                )}

                {consoleTab === "samples" && (
                  <>
                    {statement && statement.samples.length > 0 ? (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div className="rounded-lg bg-[#09090c] border border-white/[0.07] p-3">
                          <div className="font-mono text-[10px] uppercase text-[#71717a] mb-1">
                            Sample Input
                          </div>
                          <pre className="font-mono text-[12px] text-[#e4e4e7] whitespace-pre-wrap">
                            {statement.samples[0].input}
                          </pre>
                        </div>
                        <div className="rounded-lg bg-[#09090c] border border-white/[0.07] p-3">
                          <div className="font-mono text-[10px] uppercase text-[#71717a] mb-1">
                            Expected Output
                          </div>
                          <pre className="font-mono text-[12px] text-[#34d399] whitespace-pre-wrap">
                            {statement.samples[0].output}
                          </pre>
                        </div>
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-[#71717a]">
                        No inline sample cases loaded for this problem — view samples on Codeforces.
                      </p>
                    )}
                  </>
                )}

                {consoleTab === "review" && (
                  <>
                    {optimizing ? (
                      <div className="flex items-center gap-2 text-[12.5px] text-[#d4d4d8]">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Analyzing time &amp; space complexity with Gemini...</span>
                      </div>
                    ) : optimizeError ? (
                      <div className="text-[12.5px] text-[#fb7185]">{optimizeError}</div>
                    ) : review ? (
                      <div className="space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2 text-[12px] font-mono">
                            <span className="text-[#a1a1aa]">{review.currentComplexity}</span>
                            <span className="text-[#52525b]">→</span>
                            <span className="text-[#34d399]">{review.optimizedComplexity}</span>
                          </div>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleCodeChange(review.optimizedCode)}
                              className="px-2.5 py-1 rounded-lg bg-white/[0.08] hover:bg-white/[0.14] text-[11.5px] text-[#fafafa] cursor-pointer"
                            >
                              Apply to Editor
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                void navigator.clipboard.writeText(review.optimizedCode);
                                setCopiedOpt(true);
                                setTimeout(() => setCopiedOpt(false), 1500);
                              }}
                              className="px-2.5 py-1 rounded-lg bg-white/[0.05] text-[11.5px] text-[#d4d4d8] cursor-pointer"
                            >
                              {copiedOpt ? "Copied" : "Copy"}
                            </button>
                          </div>
                        </div>
                        <p className="text-[13px] text-[#d4d4d8] leading-[20px]">
                          {review.summary}
                        </p>
                        {review.improvements && review.improvements.length > 0 && (
                          <ul className="space-y-1 text-[12.5px] text-[#a1a1aa] list-disc pl-4">
                            {review.improvements.map((imp, idx) => (
                              <li key={idx}>{imp}</li>
                            ))}
                          </ul>
                        )}
                        <div className="rounded-xl border border-white/[0.08] overflow-hidden">
                          <MonodotCodeEditor
                            value={review.optimizedCode}
                            language={language}
                            readOnly
                            minHeight="220px"
                            maxHeight={consoleExpanded ? "560px" : "360px"}
                            fontSize={Math.max(13, fontSize)}
                          />
                        </div>
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-[#71717a]">
                        Click <strong className="text-[#fafafa]">Optimize It</strong> to review complexity and get a cleaner, faster implementation.
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          )}

          {/* Sticky Bottom Action Bar */}
          <div className="shrink-0 px-4 py-2.5 border-t border-white/[0.07] bg-[#0b0b0f] flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setConsoleOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[12px] text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
              >
                <Terminal className="w-3.5 h-3.5" />
                <span>Console</span>
                {consoleOpen ? (
                  <ChevronDown className="w-3.5 h-3.5" />
                ) : (
                  <ChevronUp className="w-3.5 h-3.5" />
                )}
              </button>

              <button
                type="button"
                onClick={() => void handleOptimize()}
                disabled={optimizing || code.trim().length < 10 || aiLimitReached}
                title={
                  aiLimitReached
                    ? `Daily AI limit reached (${dailyPromptLimit}/${dailyPromptLimit})`
                    : `Uses 1 daily AI prompt (${dailyPromptsUsed}/${dailyPromptLimit} used today)`
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full btn-subtle text-[12px] font-medium cursor-pointer disabled:opacity-40"
              >
                {optimizing ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Sparkles className="w-3.5 h-3.5" />
                )}
                <span>{optimizing ? "Optimizing..." : "Optimize It"}</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void handleManualCheckVerdict()}
                disabled={watchingVerdict}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#10b981]/12 hover:bg-[#10b981]/20 border border-[#10b981]/25 text-[12px] text-[#34d399] font-medium cursor-pointer disabled:opacity-60"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${watchingVerdict ? "animate-spin" : ""}`}
                />
                <span>
                  {watchingVerdict ? "Watching CF..." : "Check Verdict"}
                </span>
              </button>

              <button
                type="button"
                onClick={() => void handleSubmitToCF()}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full btn-white text-[12.5px] font-semibold cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                <span>Submit</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </AppShell>
  );
}

export default function SolveProblemPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-full bg-[#050507] flex items-center justify-center text-[#71717a] text-[13px]">
          Opening coding workspace...
        </div>
      }
    >
      <SolveWorkspaceInner />
    </Suspense>
  );
}
