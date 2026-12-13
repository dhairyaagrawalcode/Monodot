"use client";

import React, { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useParams, useSearchParams } from "next/navigation";
import confetti from "canvas-confetti";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  Bookmark,
  Check,
  CheckCircle2,
  ChevronDown,
  Copy,
  ExternalLink,
  Eye,
  Lightbulb,
  Loader2,
  PartyPopper,
  Pause,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Sparkles,
  Timer,
  XCircle,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { MonodotCodeEditor } from "@/components/code-editor";
import { useArena } from "@/context/arena-context";
import { PreferredLanguage } from "@/types/arena";

const CODE_STORAGE_KEY = "monodot_saved_code_v1";
const NOTES_STORAGE_KEY = "monodot_problem_notes_v1";

const STARTER_TEMPLATES: Record<PreferredLanguage, string> = {
  "C++20": `#include <bits/stdc++.h>
using namespace std;

void solve() {
    int n;
    cin >> n;
    
}

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);
    int t = 1;
    cin >> t;
    while (t--) solve();
    return 0;
}
`,
  "Python 3": `import sys
input = sys.stdin.readline

def solve():
    n = int(input())
    

t = int(input())
for _ in range(t):
    solve()
`,
  Java: `import java.io.*;
import java.util.*;

public class Main {
    public static void main(String[] args) throws Exception {
        BufferedReader br = new BufferedReader(new InputStreamReader(System.in));
        int t = Integer.parseInt(br.readLine().trim());
        StringBuilder out = new StringBuilder();
        while (t-- > 0) {
            
        }
        System.out.print(out);
    }
}
`,
  Rust: `use std::io::{self, Read};

fn main() {
    let mut input = String::new();
    io::stdin().read_to_string(&mut input).unwrap();
    let mut it = input.split_whitespace();
    let t: usize = it.next().unwrap().parse().unwrap();
    for _ in 0..t {
        
    }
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
    particleCount: 70,
    angle: 60,
    spread: 62,
    origin: { x: 0.05, y: 0.85 },
    colors,
  });
  confetti({
    particleCount: 70,
    angle: 120,
    spread: 62,
    origin: { x: 0.95, y: 0.85 },
    colors,
  });
  window.setTimeout(() => {
    confetti({
      particleCount: 85,
      spread: 90,
      origin: { x: 0.5, y: 0.55 },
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
  const params = useParams<{ problemId: string }>();
  const searchParams = useSearchParams();
  const {
    profile,
    analytics,
    settings,
    isBookmarked,
    toggleBookmark,
    syncCodeforcesNow,
  } = useArena();

  const rawId = String(params?.problemId || "").toUpperCase();
  const parsedMatch = rawId.match(/^(\d{3,5})([A-Z]\d?)$/);
  const fallbackContestId = parsedMatch ? Number(parsedMatch[1]) : 0;
  const fallbackIndex = parsedMatch ? parsedMatch[2] : "A";

  const [meta, setMeta] = useState<ProblemMeta>({
    problemId: rawId,
    contestId: fallbackContestId,
    index: fallbackIndex,
    name: searchParams.get("name") || `Codeforces ${rawId}`,
    rating: Number(searchParams.get("rating") || "0") || undefined,
    tags: [],
    url: `https://codeforces.com/contest/${fallbackContestId}/problem/${fallbackIndex}`,
    submitUrl: `https://codeforces.com/contest/${fallbackContestId}/submit?problemIndex=${fallbackIndex}`,
  });

  const [language, setLanguage] = useState<PreferredLanguage>(
    settings.preferredLanguage || "C++20"
  );
  const [code, setCode] = useState("");
  const [notes, setNotes] = useState("");
  const [tagsRevealed, setTagsRevealed] = useState(false);
  const [hintLevel, setHintLevel] = useState(0);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [copied, setCopied] = useState(false);

  // Live submission & verdict state
  const [watchingVerdict, setWatchingVerdict] = useState(false);
  const [verdictInfo, setVerdictInfo] = useState<VerdictInfo | null>(null);
  const [submitBanner, setSubmitBanner] = useState<string | null>(null);
  const [celebrated, setCelebrated] = useState(false);
  const watchStartEpochRef = useRef<number>(0);
  const pollTimerRef = useRef<number | null>(null);

  // Optimize It state
  const [optimizing, setOptimizing] = useState(false);
  const [optimizeError, setOptimizeError] = useState<string | null>(null);
  const [review, setReview] = useState<OptimizeReview | null>(null);
  const [copiedOpt, setCopiedOpt] = useState(false);

  const alreadySolved = useMemo(
    () => (analytics.solvedProblemIds ?? []).includes(rawId),
    [analytics.solvedProblemIds, rawId]
  );

  // Load real problem metadata from official CF problemset cache
  useEffect(() => {
    if (!rawId) return;
    let active = true;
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
    return () => {
      active = false;
    };
  }, [rawId]);

  // Load saved code & notes from localStorage
  useEffect(() => {
    if (!rawId) return;
    try {
      const codeRaw = localStorage.getItem(CODE_STORAGE_KEY);
      if (codeRaw) {
        const map = JSON.parse(codeRaw) as Record<string, string>;
        if (map[rawId]) setCode(map[rawId]);
      }
      const notesRaw = localStorage.getItem(NOTES_STORAGE_KEY);
      if (notesRaw) {
        const map = JSON.parse(notesRaw) as Record<string, string>;
        if (map[rawId]) setNotes(map[rawId]);
      }
    } catch {}
  }, [rawId]);

  // Stopwatch
  useEffect(() => {
    if (!timerRunning) return;
    const id = window.setInterval(() => setElapsedSec((s) => s + 1), 1000);
    return () => window.clearInterval(id);
  }, [timerRunning]);

  // Cleanup verdict poller on unmount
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
      } catch {
        // retry on next tick
      }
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
    watchStartEpochRef.current = startedAtSec;
    setVerdictInfo(null);
    setCelebrated(false);
    setWatchingVerdict(true);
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
    await checkVerdictOnce(0);
    setWatchingVerdict(false);
  };

  const handleOptimize = async () => {
    if (!code.trim() || optimizing) return;
    setOptimizing(true);
    setOptimizeError(null);
    setReview(null);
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

  const showTags = !settings.spoilerShield || alreadySolved || tagsRevealed || celebrated;
  const hints = useMemo(() => buildHints(meta.tags), [meta.tags]);
  const hintTitles = ["1. Where to start", "2. Key idea", "3. Watch out for"];
  const saved = isBookmarked(meta.problemId);

  const topBarLeft = (
    <div className="flex items-center gap-2.5 min-w-0">
      <Link
        href="/coach"
        className="inline-flex items-center gap-1.5 text-[12.5px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors shrink-0"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        <span>Today</span>
      </Link>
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
        {/* LEFT PANE: Problem Statement, Metadata & 3-Step Hints */}
        <div className="lg:col-span-5 border-b lg:border-b-0 lg:border-r border-white/[0.065] overflow-y-auto p-5 space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-[20px] font-semibold text-[#fafafa] tracking-[-0.02em]">
                {meta.name}
              </h1>
              <span className="font-mono text-[12px] px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[#a1a1aa]">
                {meta.problemId}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-[12px]">
              {showTags ? (
                <>
                  {meta.rating && (
                    <span className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] font-mono text-[#e4e4e7]">
                      Rating {meta.rating}
                    </span>
                  )}
                  {meta.tags.map((t) => (
                    <span
                      key={t}
                      className="px-2 py-0.5 rounded-md bg-white/[0.03] border border-white/[0.07] text-[#a1a1aa]"
                    >
                      {t}
                    </span>
                  ))}
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => setTagsRevealed(true)}
                  className="inline-flex items-center gap-1.5 text-[12px] text-[#71717a] hover:text-[#fafafa] transition-colors cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Show rating &amp; tags</span>
                </button>
              )}
            </div>

            <div className="rounded-xl bg-[#0e0e12] border border-white/[0.08] p-4 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12.5px] font-medium text-[#fafafa]">
                  Problem Statement
                </span>
                <span className="font-mono text-[11px] text-[#71717a]">
                  Contest #{meta.contestId} · {meta.index}
                </span>
              </div>
              <p className="text-[12.5px] leading-[19px] text-[#a1a1aa]">
                Codeforces protects full problem statements behind Cloudflare, so open the official statement side-by-side — then write and submit your code right here.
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
          </div>

          {/* Scratchpad / Pasted Statement & Sample Cases */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[12px] font-medium text-[#a1a1aa]">
                Statement / Constraints / Scratchpad
              </label>
              <span className="font-mono text-[10.5px] text-[#52525b]">
                Auto-saved
              </span>
            </div>
            <textarea
              value={notes}
              onChange={(e) => handleNotesChange(e.target.value)}
              rows={7}
              placeholder="Paste the problem statement, constraints (N ≤ 2e5), sample input/output, or your approach notes here..."
              className="w-full rounded-xl bg-[#0b0b0f] border border-white/[0.08] focus:border-white/25 p-3.5 text-[12.5px] leading-[20px] text-[#e4e4e7] placeholder:text-[#52525b] focus:outline-none resize-y"
            />
          </div>

          {/* 3-Step Non-Spoiler Hints */}
          <div className="rounded-xl bg-[#0e0e12] border border-white/[0.08] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-[12.5px] font-medium text-[#fafafa]">
                <Lightbulb className="w-4 h-4 text-[#fbbf24]" />
                <span>Step-by-Step Hints</span>
              </div>
              <span className="font-mono text-[11px] text-[#71717a]">
                {hintLevel} / 3
              </span>
            </div>

            {hintLevel > 0 && (
              <div className="space-y-2">
                {hints.slice(0, hintLevel).map((h, i) => (
                  <div
                    key={i}
                    className="rounded-lg bg-[#09090c] border border-white/[0.07] px-3 py-2.5"
                  >
                    <div className="text-[11.5px] font-semibold text-[#fafafa] mb-0.5">
                      {hintTitles[i]}
                    </div>
                    <p className="text-[12px] leading-[18px] text-[#a1a1aa]">
                      {h}
                    </p>
                  </div>
                ))}
              </div>
            )}

            {hintLevel < 3 && (
              <button
                type="button"
                onClick={() => setHintLevel((l) => Math.min(3, l + 1))}
                className="w-full py-2 px-3 rounded-lg bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.09] text-[12px] font-medium text-[#fafafa] transition-colors cursor-pointer"
              >
                Reveal Hint {hintLevel + 1}
              </button>
            )}
          </div>
        </div>

        {/* RIGHT PANE: CodeMirror 6 IDE + Submit + Live Verdict + Party Popper */}
        <div className="lg:col-span-7 flex flex-col min-h-0 overflow-y-auto p-5 space-y-4">
          {/* Accepted Party Popper Celebration Card */}
          {celebrated && verdictInfo?.isAccepted && (
            <motion.div
              initial={{ opacity: 0, y: -8, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
              className="rounded-2xl bg-[#10b981]/[0.1] border border-[#10b981]/35 p-4 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#10b981]/20 border border-[#10b981]/35 flex items-center justify-center shrink-0">
                  <PartyPopper className="w-5 h-5 text-[#34d399]" />
                </div>
                <div>
                  <div className="text-[14.5px] font-semibold text-[#fafafa]">
                    Accepted on Codeforces!
                  </div>
                  <div className="font-mono text-[11.5px] text-[#a1a1aa] mt-0.5">
                    {verdictInfo.runtimeMs}ms · {formatMemory(verdictInfo.memoryKb)} ·{" "}
                    {verdictInfo.language || language}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => firePartyPopper()}
                  className="px-3 py-1.5 rounded-full bg-white/[0.06] hover:bg-white/[0.12] border border-white/[0.12] text-[12px] text-[#fafafa] cursor-pointer"
                >
                  🎉 Replay
                </button>
                <button
                  type="button"
                  onClick={() => void handleOptimize()}
                  disabled={optimizing || code.trim().length < 10}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full btn-white text-[12px] font-semibold cursor-pointer disabled:opacity-40"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Optimize It</span>
                </button>
              </div>
            </motion.div>
          )}

          {/* Non-AC Verdict Banner */}
          {verdictInfo && !verdictInfo.isAccepted && !verdictInfo.isTesting && (
            <div className="rounded-xl bg-[#f43f5e]/10 border border-[#f43f5e]/30 px-4 py-3 flex flex-wrap items-center justify-between gap-2 text-[12.5px]">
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
          )}

          {/* Code Editor Card */}
          <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] overflow-hidden flex flex-col">
            {/* Toolbar */}
            <div className="px-4 py-2.5 border-b border-white/[0.065] bg-[#0b0b0f] flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <div className="relative inline-flex items-center">
                  <select
                    value={language}
                    onChange={(e) =>
                      setLanguage(e.target.value as PreferredLanguage)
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
                  Insert Template
                </button>
              </div>

              <div className="flex items-center gap-2">
                <span className="font-mono text-[11px] text-[#52525b]">
                  {code ? `${code.split("\n").length} lines · Auto-saved` : "Auto-saved"}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    if (!code.trim()) return;
                    void navigator.clipboard.writeText(code);
                    setCopied(true);
                    setTimeout(() => setCopied(false), 1500);
                  }}
                  disabled={!code.trim()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11.5px] text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer disabled:opacity-40"
                >
                  {copied ? (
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

            <MonodotCodeEditor
              value={code}
              language={language}
              onChange={handleCodeChange}
              minHeight="380px"
              maxHeight="540px"
              placeholder={`Write your ${language} solution for ${meta.problemId} here, then click Submit...`}
            />

            {/* Bottom Submit & Verdict Bar */}
            <div className="px-4 py-3 border-t border-white/[0.065] bg-[#0b0b0f] flex flex-wrap items-center justify-between gap-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleSubmitToCF()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full btn-white text-[12.5px] font-semibold cursor-pointer"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>Submit</span>
                </button>

                <button
                  type="button"
                  onClick={() => void handleOptimize()}
                  disabled={optimizing || code.trim().length < 10}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full btn-subtle text-[12.5px] font-medium cursor-pointer disabled:opacity-40"
                >
                  {optimizing ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  ) : (
                    <Sparkles className="w-3.5 h-3.5" />
                  )}
                  <span>{optimizing ? "Optimizing..." : "Optimize It"}</span>
                </button>
              </div>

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
                  {watchingVerdict ? "Watching CF Verdict..." : "Check Verdict"}
                </span>
              </button>
            </div>
          </div>

          {submitBanner && (
            <div className="rounded-xl bg-white/[0.03] border border-white/[0.09] px-4 py-2.5 flex items-center justify-between gap-2 text-[12.5px] text-[#d4d4d8]">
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
                  className="text-[11.5px] text-[#71717a] hover:text-[#fafafa] shrink-0 cursor-pointer"
                >
                  Stop
                </button>
              )}
            </div>
          )}

          {optimizeError && (
            <div className="rounded-xl bg-[#f43f5e]/10 border border-[#f43f5e]/25 px-4 py-2.5 text-[12.5px] text-[#fb7185]">
              {optimizeError}
            </div>
          )}

          {/* AI Optimization Review Result */}
          {review && (
            <section className="rounded-2xl bg-[#0e0e12] border border-white/[0.1] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Zap className="w-4 h-4 text-[#fafafa]" />
                  <h3 className="text-[14.5px] font-semibold text-[#fafafa]">
                    AI Optimization Review
                  </h3>
                </div>
                <span className="px-2.5 py-0.5 rounded-full text-[11.5px] font-medium bg-[#38bdf8]/12 border border-[#38bdf8]/30 text-[#38bdf8]">
                  {review.verdict}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="rounded-xl bg-[#09090c] border border-white/[0.07] p-3">
                  <div className="text-[10.5px] uppercase tracking-wider text-[#71717a] mb-0.5">
                    Current
                  </div>
                  <div className="font-mono text-[12px] text-[#d4d4d8]">
                    {review.currentComplexity}
                  </div>
                </div>
                <div className="rounded-xl bg-[#09090c] border border-[#10b981]/25 p-3">
                  <div className="text-[10.5px] uppercase tracking-wider text-[#34d399] mb-0.5">
                    Optimized
                  </div>
                  <div className="font-mono text-[12px] text-[#fafafa]">
                    {review.optimizedComplexity}
                  </div>
                </div>
              </div>

              <p className="text-[13px] leading-[21px] text-[#d4d4d8]">
                {review.summary}
              </p>

              <div className="rounded-xl bg-[#09090c] border border-white/[0.08] overflow-hidden">
                <div className="px-3.5 py-2 border-b border-white/[0.06] flex items-center justify-between">
                  <span className="font-mono text-[11.5px] text-[#a1a1aa]">
                    Optimized {language}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCodeChange(review.optimizedCode)}
                      className="px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[11.5px] text-[#fafafa] cursor-pointer"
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
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[11.5px] text-[#d4d4d8] cursor-pointer"
                    >
                      {copiedOpt ? (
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
                <MonodotCodeEditor
                  value={review.optimizedCode}
                  language={language}
                  readOnly
                  minHeight="160px"
                  maxHeight="420px"
                />
              </div>
            </section>
          )}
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
