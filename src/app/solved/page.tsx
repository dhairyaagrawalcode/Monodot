"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  BookOpen,
  Check,
  CheckCircle2,
  ChevronDown,
  Code2,
  Copy,
  ExternalLink,
  Loader2,
  Maximize2,
  RefreshCw,
  Search,
  Send,
  Sparkles,
  Zap,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { MonodotCodeEditor } from "@/components/code-editor";
import { useMonodot } from "@/context/monodot-context";
import { PreferredLanguage, SolvedSubmission } from "@/types/monodot";

const CODE_STORAGE_KEY = "monodot_saved_code_v1";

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

interface ActiveProblem {
  problemId: string;
  contestId: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
  problemUrl: string;
  submissionUrl?: string;
  runtimeMs?: number;
  memoryKb?: number;
  language?: string;
  isSolved: boolean;
}

interface OptimizeReview {
  currentComplexity: string;
  optimizedComplexity: string;
  verdict: "Already optimal" | "Can be cleaner" | "Major speedup possible";
  summary: string;
  improvements: string[];
  optimizedCode: string;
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

function parseCFProblemId(raw: string): { contestId: number; index: string; problemId: string } | null {
  const cleaned = raw.trim().toUpperCase();
  const urlMatch = cleaned.match(/CONTEST\/(\d+)\/PROBLEM\/([A-Z]\d?)/);
  if (urlMatch) {
    return {
      contestId: Number(urlMatch[1]),
      index: urlMatch[2],
      problemId: `${urlMatch[1]}${urlMatch[2]}`,
    };
  }
  const shortMatch = cleaned.match(/^(\d{1,5})([A-Z]\d?)$/);
  if (shortMatch) {
    return {
      contestId: Number(shortMatch[1]),
      index: shortMatch[2],
      problemId: `${shortMatch[1]}${shortMatch[2]}`,
    };
  }
  return null;
}

function formatMemory(kb?: number): string {
  if (!kb || kb <= 0) return "—";
  if (kb >= 1024) return `${(kb / 1024).toFixed(1)} MB`;
  return `${kb} KB`;
}

function SolvedWorkspaceInner() {
  const searchParams = useSearchParams();
  const {
    profile,
    analytics,
    settings,
    setVerifiedAccount,
    dailyPromptsUsed,
    dailyPromptLimit,
    recordDailyPromptUsed,
    timeRemainingLabel,
  } = useMonodot();
  const aiLimitReached = dailyPromptsUsed >= dailyPromptLimit;

  const solvedList: SolvedSubmission[] = useMemo(
    () => analytics.solvedSubmissions ?? [],
    [analytics.solvedSubmissions]
  );

  const solvedIdSet = useMemo(
    () => new Set(analytics.solvedProblemIds ?? []),
    [analytics.solvedProblemIds]
  );

  const [searchQuery, setSearchQuery] = useState("");
  const [customIdInput, setCustomIdInput] = useState("");
  const [selected, setSelected] = useState<ActiveProblem | null>(null);
  const [language, setLanguage] = useState<PreferredLanguage>(
    settings.preferredLanguage || "C++20"
  );
  const [savedCodeMap, setSavedCodeMap] = useState<Record<string, string>>({});
  const [code, setCode] = useState("");
  const [copied, setCopied] = useState(false);
  const [submitNotice, setSubmitNotice] = useState<string | null>(null);
  const [checkingVerdict, setCheckingVerdict] = useState(false);
  const [verdictNotice, setVerdictNotice] = useState<string | null>(null);
  const [optimizing, setOptimizing] = useState(false);
  const [optimizeError, setOptimizeError] = useState<string | null>(null);
  const [review, setReview] = useState<OptimizeReview | null>(null);
  const [copiedOptimized, setCopiedOptimized] = useState(false);
  const [statement, setStatement] = useState<StatementData | null>(null);
  const [loadingStatement, setLoadingStatement] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [savingPaste, setSavingPaste] = useState(false);
  const [pasteError, setPasteError] = useState<string | null>(null);

  const handleSavePastedStatement = async () => {
    if (!selected || !pasteText.trim() || savingPaste) return;
    setSavingPaste(true);
    setPasteError(null);
    try {
      const res = await fetch("/api/cf/statement", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId: selected.problemId,
          name: selected.name,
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

  // Load saved code snippets from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(CODE_STORAGE_KEY);
      if (raw) setSavedCodeMap(JSON.parse(raw));
    } catch {}
  }, []);

  // Track which ?problem= query we've already applied so this effect never re-selects in a loop
  const appliedQueryRef = React.useRef<string | null>(null);
  const savedCodeMapRef = React.useRef<Record<string, string>>({});
  savedCodeMapRef.current = savedCodeMap;

  // Initialize selected problem from query params (e.g. from Today Coach) or first solved problem
  useEffect(() => {
    const qProb = searchParams.get("problem");
    const queryKey = qProb ? `${qProb}|${solvedList.length}` : null;
    if (qProb && appliedQueryRef.current !== queryKey) {
      appliedQueryRef.current = queryKey;
      const parsed = parseCFProblemId(qProb);
      if (parsed) {
        const match = solvedList.find((s) => s.problemId === parsed.problemId);
        if (match) {
          setSelected({
            problemId: match.problemId,
            contestId: match.contestId,
            index: match.index,
            name: match.name,
            rating: match.rating,
            tags: match.tags,
            problemUrl: match.problemUrl,
            submissionUrl: match.submissionUrl,
            runtimeMs: match.runtimeMs,
            memoryKb: match.memoryKb,
            language: match.language,
            isSolved: true,
          });
        } else {
          setSelected({
            problemId: parsed.problemId,
            contestId: parsed.contestId,
            index: parsed.index,
            name: searchParams.get("name") || `Problem ${parsed.problemId}`,
            rating: Number(searchParams.get("rating") || "0") || undefined,
            tags: [],
            problemUrl: `https://codeforces.com/contest/${parsed.contestId}/problem/${parsed.index}`,
            isSolved: solvedIdSet.has(parsed.problemId),
          });
        }
        return;
      }
    }
    if (qProb) return;

    if (solvedList.length > 0) {
      const first = solvedList[0];
      setSelected((prev) =>
        prev
          ? prev
          : {
              problemId: first.problemId,
              contestId: first.contestId,
              index: first.index,
              name: first.name,
              rating: first.rating,
              tags: first.tags,
              problemUrl: first.problemUrl,
              submissionUrl: first.submissionUrl,
              runtimeMs: first.runtimeMs,
              memoryKb: first.memoryKb,
              language: first.language,
              isSolved: true,
            }
      );
    }
  }, [searchParams, solvedList, solvedIdSet]);

  // Sync editor content & load inline statement when selected problem ID changes
  const selectedProblemId = selected?.problemId;
  const selectedProblemName = selected?.name ?? "";
  useEffect(() => {
    if (!selectedProblemId) return;
    setCode(savedCodeMapRef.current[selectedProblemId] ?? "");
    setReview(null);
    setOptimizeError(null);
    setSubmitNotice(null);
    setVerdictNotice(null);

    let active = true;
    setLoadingStatement(true);
    setStatement(null);
    fetch(
      `/api/cf/statement?problemId=${encodeURIComponent(
        selectedProblemId
      )}&name=${encodeURIComponent(selectedProblemName)}`
    )
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (active && data && !data.unavailable && Array.isArray(data.statement)) {
          setStatement(data as StatementData);
        }
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingStatement(false);
      });

    return () => {
      active = false;
    };
  }, [selectedProblemId, selectedProblemName]);

  // Load saved code once localStorage snippets arrive (without clobbering typing)
  useEffect(() => {
    if (!selectedProblemId) return;
    const saved = savedCodeMap[selectedProblemId];
    if (saved !== undefined) {
      setCode((prev) => (prev ? prev : saved));
    }
  }, [savedCodeMap, selectedProblemId]);

  const handleCodeChange = (nextCode: string) => {
    setCode(nextCode);
    if (!selected) return;
    setSavedCodeMap((prev) => {
      const updated = { ...prev, [selected.problemId]: nextCode };
      try {
        localStorage.setItem(CODE_STORAGE_KEY, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  };

  const handleForceSync = async () => {
    if (!profile.handle || checkingVerdict) return;
    setCheckingVerdict(true);
    setVerdictNotice(null);
    try {
      const params = new URLSearchParams({
        handle: profile.handle,
        timezone: settings.timezone,
        targetRating: String(settings.targetRating),
        email: profile.googleEmail || "",
        force: "1",
      });
      const res = await fetch(`/api/cf/sync?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        setVerdictNotice(
          profile.handle === "monodot_demo"
            ? "You're viewing the Demo workspace — connect your real Codeforces handle to sync live solves."
            : data.error || "Could not sync Codeforces right now."
        );
        return;
      }
      if (data.profile && data.analytics) {
        setVerifiedAccount(data.profile, data.analytics);
        if (selected) {
          const isNowSolved = (data.analytics.solvedProblemIds ?? []).includes(
            selected.problemId
          );
          if (isNowSolved) {
            const sub = (data.analytics.solvedSubmissions ?? []).find(
              (s: SolvedSubmission) => s.problemId === selected.problemId
            );
            setSelected((prev) =>
              prev
                ? {
                    ...prev,
                    isSolved: true,
                    runtimeMs: sub?.runtimeMs ?? prev.runtimeMs,
                    memoryKb: sub?.memoryKb ?? prev.memoryKb,
                    submissionUrl: sub?.submissionUrl ?? prev.submissionUrl,
                  }
                : prev
            );
            setVerdictNotice(
              `Accepted on Codeforces ✓${sub ? ` (${sub.runtimeMs}ms · ${formatMemory(sub.memoryKb)})` : ""}`
            );
          } else {
            const attempts =
              data.analytics.attemptedProblemMap?.[selected.problemId] ?? 0;
            setVerdictNotice(
              attempts > 0
                ? `Latest submission not AC yet (${attempts} attempt${attempts === 1 ? "" : "s"}).`
                : "Synced with Codeforces — no AC submission detected for this problem yet."
            );
          }
        }
      }
    } catch {
      setVerdictNotice("Could not reach Codeforces right now.");
    } finally {
      setCheckingVerdict(false);
    }
  };

  const handleOpenCustomProblem = (e: React.FormEvent) => {
    e.preventDefault();
    const parsed = parseCFProblemId(customIdInput);
    if (!parsed) return;
    const match = solvedList.find((s) => s.problemId === parsed.problemId);
    if (match) {
      setSelected({
        problemId: match.problemId,
        contestId: match.contestId,
        index: match.index,
        name: match.name,
        rating: match.rating,
        tags: match.tags,
        problemUrl: match.problemUrl,
        submissionUrl: match.submissionUrl,
        runtimeMs: match.runtimeMs,
        memoryKb: match.memoryKb,
        language: match.language,
        isSolved: true,
      });
    } else {
      setSelected({
        problemId: parsed.problemId,
        contestId: parsed.contestId,
        index: parsed.index,
        name: `Codeforces ${parsed.problemId}`,
        tags: [],
        problemUrl: `https://codeforces.com/contest/${parsed.contestId}/problem/${parsed.index}`,
        isSolved: solvedIdSet.has(parsed.problemId),
      });
    }
    setCustomIdInput("");
  };

  const handleCopyAndSubmit = async () => {
    if (!selected) return;
    if (code.trim()) {
      try {
        await navigator.clipboard.writeText(code);
      } catch {}
    }
    const submitUrl = `https://codeforces.com/contest/${selected.contestId}/submit?problemIndex=${selected.index}`;
    window.open(submitUrl, "_blank", "noopener,noreferrer");
    setSubmitNotice(
      "Code copied to clipboard & CF Submit opened — paste, submit, then click Check Verdict."
    );
  };

  const handleOptimize = async () => {
    if (!selected || !code.trim() || optimizing) return;
    if (aiLimitReached) {
      setOptimizeError(
        `Daily AI limit reached (${dailyPromptLimit}/${dailyPromptLimit} prompts used today). Resets in ${timeRemainingLabel}.`
      );
      return;
    }
    recordDailyPromptUsed();
    setOptimizing(true);
    setOptimizeError(null);
    setReview(null);
    try {
      const res = await fetch("/api/optimize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          problemId: selected.problemId,
          problemName: selected.name,
          rating: selected.rating,
          tags: selected.tags,
          language,
          code,
          runtimeMs: selected.runtimeMs,
          memoryKb: selected.memoryKb,
          handle: profile.handle,
          userRating: profile.rating,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not optimize code.");
      }
      setReview(data as OptimizeReview);
    } catch (err) {
      setOptimizeError(
        err instanceof Error ? err.message : "Optimization failed."
      );
    } finally {
      setOptimizing(false);
    }
  };

  const filteredSolved = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return solvedList;
    return solvedList.filter(
      (s) =>
        s.problemId.toLowerCase().includes(q) ||
        s.name.toLowerCase().includes(q) ||
        s.tags.some((t) => t.toLowerCase().includes(q))
    );
  }, [solvedList, searchQuery]);

  const topBarLeft = (
    <div className="flex items-center gap-2.5 min-w-0">
      <h1 className="text-[14.5px] font-semibold text-[#fafafa] tracking-[-0.015em]">
        Solved &amp; Code Lab
      </h1>
      <span className="text-white/15">·</span>
      <span className="text-[12px] text-[#71717a] truncate">
        {analytics.totalSolvedCount} solved on Codeforces
      </span>
    </div>
  );

  const topBarRight = (
    <button
      type="button"
      onClick={() => void handleForceSync()}
      disabled={checkingVerdict}
      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-subtle text-[12px] font-medium cursor-pointer disabled:opacity-50"
    >
      <RefreshCw className={`w-3.5 h-3.5 ${checkingVerdict ? "animate-spin" : ""}`} />
      <span>{checkingVerdict ? "Syncing..." : "Sync Solves"}</span>
    </button>
  );

  return (
    <AppShell topBarLeft={topBarLeft} topBarRight={topBarRight}>
      <div className="flex-1 min-h-0 flex flex-col lg:flex-row overflow-hidden">
        {/* LEFT PANE: Real Solved Problems List */}
        <div className="w-full lg:w-[340px] shrink-0 border-b lg:border-b-0 lg:border-r border-white/[0.065] flex flex-col min-h-0 max-h-[38vh] lg:max-h-none">
          <div className="p-3.5 space-y-2.5 border-b border-white/[0.06]">
            <div className="flex items-center gap-2 rounded-xl bg-white/[0.035] border border-white/[0.08] px-3 py-2 focus-within:border-white/25">
              <Search className="w-3.5 h-3.5 text-[#71717a] shrink-0" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search solved problems..."
                className="flex-1 bg-transparent border-0 p-0 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
              />
            </div>

            <form onSubmit={handleOpenCustomProblem} className="flex gap-1.5">
              <input
                type="text"
                value={customIdInput}
                onChange={(e) => setCustomIdInput(e.target.value)}
                placeholder="Open any CF ID (e.g. 1992B)"
                className="flex-1 rounded-lg bg-[#0c0c10] border border-white/[0.08] focus:border-white/25 px-2.5 py-1.5 text-[12px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!customIdInput.trim()}
                className="px-2.5 py-1.5 rounded-lg bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-[11.5px] font-medium text-[#fafafa] cursor-pointer disabled:opacity-35"
              >
                Open
              </button>
            </form>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-white/[0.05]">
            {filteredSolved.length === 0 ? (
              <div className="p-6 text-center space-y-3">
                <p className="text-[12.5px] text-[#71717a]">
                  {solvedList.length === 0
                    ? "Click Sync Solves to load your recent Codeforces AC submissions with runtime & memory."
                    : "No solved problems match that search."}
                </p>
                {solvedList.length === 0 && (
                  <button
                    type="button"
                    onClick={() => void handleForceSync()}
                    disabled={checkingVerdict}
                    className="px-3.5 py-1.5 rounded-full btn-white text-[12px] font-semibold cursor-pointer"
                  >
                    {checkingVerdict ? "Syncing..." : "Load My Solves"}
                  </button>
                )}
              </div>
            ) : (
              filteredSolved.map((sub) => {
                const isActive = selected?.problemId === sub.problemId;
                const hasSavedCode = Boolean(savedCodeMap[sub.problemId]?.trim());
                return (
                  <button
                    key={sub.problemId}
                    type="button"
                    onClick={() =>
                      setSelected({
                        problemId: sub.problemId,
                        contestId: sub.contestId,
                        index: sub.index,
                        name: sub.name,
                        rating: sub.rating,
                        tags: sub.tags,
                        problemUrl: sub.problemUrl,
                        submissionUrl: sub.submissionUrl,
                        runtimeMs: sub.runtimeMs,
                        memoryKb: sub.memoryKb,
                        language: sub.language,
                        isSolved: true,
                      })
                    }
                    className={`w-full text-left px-4 py-3 transition-colors cursor-pointer ${
                      isActive
                        ? "bg-white/[0.07]"
                        : "hover:bg-white/[0.03]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[13px] font-medium text-[#fafafa] truncate">
                        {sub.name}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        {hasSavedCode && (
                          <span
                            title="Code saved in Monodot"
                            className="w-1.5 h-1.5 rounded-full bg-[#34d399]"
                          />
                        )}
                        <span className="font-mono text-[11px] text-[#71717a]">
                          {sub.problemId}
                        </span>
                      </div>
                    </div>
                    {sub.rating && (
                      <div className="flex items-center gap-2 mt-1 text-[11px] text-[#71717a] tabular-nums">
                        <span className="text-[#a1a1aa]">Rating {sub.rating}</span>
                      </div>
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* RIGHT PANE: In-App Code Editor + Optimize It + CF Submit */}
        <div className="flex-1 min-w-0 flex flex-col overflow-y-auto">
          {!selected ? (
            <div className="flex-1 flex items-center justify-center p-8 text-center">
              <div className="max-w-[360px] space-y-2">
                <Code2 className="w-7 h-7 text-[#52525b] mx-auto" />
                <h2 className="text-[16px] font-semibold text-[#fafafa]">
                  Select a problem to open the Code Lab
                </h2>
                <p className="text-[13px] text-[#71717a]">
                  Pick any solved problem on the left or enter a Codeforces ID to write, submit, and optimize your solution with AI.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-5 sm:p-6 space-y-5 max-w-[920px] w-full mx-auto">
              {/* Problem Header */}
              <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-white/[0.065]">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-[19px] font-semibold text-[#fafafa] tracking-[-0.02em]">
                      {selected.name}
                    </h2>
                    <span className="font-mono text-[12px] px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] text-[#a1a1aa]">
                      {selected.problemId}
                    </span>
                    {selected.rating && (
                      <span className="font-mono text-[11.5px] text-[#a1a1aa]">
                        Rating {selected.rating}
                      </span>
                    )}
                    {selected.isSolved && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#10b981]/15 border border-[#10b981]/30 text-[11px] font-medium text-[#34d399]">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>AC</span>
                      </span>
                    )}
                  </div>
                  {selected.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1.5 pt-0.5">
                      {selected.tags.map((t) => (
                        <span
                          key={t}
                          className="px-2 py-0.5 rounded bg-white/[0.035] border border-white/[0.07] text-[11px] text-[#71717a]"
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/solve/${encodeURIComponent(selected.problemId)}?name=${encodeURIComponent(selected.name)}${selected.rating ? `&rating=${selected.rating}` : ""}&from=solved`}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-white text-[12px] font-semibold"
                  >
                    <Maximize2 className="w-3 h-3" />
                    <span>Split Workspace</span>
                  </Link>
                  <a
                    href={selected.problemUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-subtle text-[12px] font-medium"
                  >
                    <span>Problem</span>
                    <ExternalLink className="w-3 h-3" />
                  </a>
                  {selected.submissionUrl && (
                    <a
                      href={selected.submissionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-subtle text-[12px] font-medium"
                    >
                      <span>View AC on CF</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>

              {/* Unified Question -> Code Flow */}
              <div className="space-y-5">
                {/* 1. PROBLEM STATEMENT CARD */}
                <section className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-4">
                  <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.06]">
                    <div className="flex items-center gap-2">
                      <BookOpen className="w-3.5 h-3.5 text-[#38bdf8]" />
                      <h3 className="text-[13px] font-semibold text-[#fafafa]">
                        Question Statement
                      </h3>
                    </div>
                    {statement && (
                      <span className="font-mono text-[11px] text-[#71717a]">
                        {statement.timeLimit} · {statement.memoryLimit}
                      </span>
                    )}
                  </div>

                  {loadingStatement ? (
                    <div className="space-y-2.5 animate-pulse">
                      <div className="h-3.5 w-full rounded bg-white/[0.06]" />
                      <div className="h-3.5 w-5/6 rounded bg-white/[0.06]" />
                      <div className="h-20 w-full rounded-xl bg-white/[0.04] mt-3" />
                    </div>
                  ) : statement ? (
                    <>
                      <div className="space-y-3 text-[13.5px] leading-[22px] text-[#d4d4d8]">
                        {statement.statement.map((p, i) => (
                          <p key={i}>{p}</p>
                        ))}
                      </div>
                      {statement.inputSpec && (
                        <div className="space-y-1">
                          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#fafafa]">
                            Input
                          </div>
                          <p className="text-[13px] text-[#a1a1aa] leading-[20px]">
                            {statement.inputSpec}
                          </p>
                        </div>
                      )}
                      {statement.outputSpec && (
                        <div className="space-y-1">
                          <div className="text-[11.5px] font-semibold uppercase tracking-wider text-[#fafafa]">
                            Output
                          </div>
                          <p className="text-[13px] text-[#a1a1aa] leading-[20px]">
                            {statement.outputSpec}
                          </p>
                        </div>
                      )}
                      {statement.samples.length > 0 && (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                          <div className="rounded-xl bg-[#09090c] border border-white/[0.07] p-3">
                            <div className="font-mono text-[10px] uppercase text-[#71717a] mb-1">
                              Sample Input
                            </div>
                            <pre className="font-mono text-[12px] text-[#e4e4e7] whitespace-pre-wrap">
                              {statement.samples[0].input}
                            </pre>
                          </div>
                          <div className="rounded-xl bg-[#09090c] border border-white/[0.07] p-3">
                            <div className="font-mono text-[10px] uppercase text-[#71717a] mb-1">
                              Expected Output
                            </div>
                            <pre className="font-mono text-[12px] text-[#34d399] whitespace-pre-wrap">
                              {statement.samples[0].output}
                            </pre>
                          </div>
                        </div>
                      )}
                    </>
                  ) : (
                    <div className="space-y-3.5">
                      <p className="text-[13px] text-[#a1a1aa]">
                        Statement for {selected.problemId} isn&apos;t in the shared database yet. Open it on Codeforces, or paste the copied problem text below to parse &amp; cache it.
                      </p>
                      <a
                        href={selected.problemUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full btn-white text-[12.5px] font-semibold"
                      >
                        <span>Open on Codeforces</span>
                        <ExternalLink className="w-3.5 h-3.5" />
                      </a>
                      <div className="pt-2 border-t border-white/[0.06] space-y-2">
                        <textarea
                          rows={4}
                          value={pasteText}
                          onChange={(e) => setPasteText(e.target.value)}
                          placeholder="Paste copied statement + samples from Codeforces here..."
                          className="w-full rounded-xl bg-[#09090c] border border-white/[0.09] focus:border-white/25 p-3 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none resize-y"
                        />
                        {pasteError && (
                          <p className="text-[12px] text-[#fb7185]">{pasteError}</p>
                        )}
                        <button
                          type="button"
                          onClick={() => void handleSavePastedStatement()}
                          disabled={savingPaste || pasteText.trim().length < 20}
                          className="px-4 py-1.5 rounded-full bg-white/[0.07] hover:bg-white/[0.12] border border-white/[0.1] text-[12px] font-medium text-[#fafafa] transition-colors cursor-pointer disabled:opacity-40"
                        >
                          {savingPaste
                            ? "Parsing & saving..."
                            : "Parse & Save Statement"}
                        </button>
                      </div>
                    </div>
                  )}
                </section>

                {/* 2. CODE EDITOR & OPTIMIZER */}
                <div className="space-y-5 min-w-0">
              {/* Editor Shell */}
              <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] overflow-hidden">
                <div className="px-4 py-2.5 border-b border-white/[0.065] flex flex-wrap items-center justify-between gap-2 bg-[#0b0b0f]">
                  <div className="flex items-center gap-2">
                    <div className="relative inline-flex items-center">
                      <select
                        data-custom-chevron="true"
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
                      onClick={() =>
                        handleCodeChange(STARTER_TEMPLATES[language])
                      }
                      className="px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-[11.5px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
                    >
                      Insert Template
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="font-mono text-[11px] text-[#52525b]">
                      {code ? `${code.split("\n").length} lines · Auto-saved` : "Auto-saved per problem"}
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
                  minHeight="320px"
                  maxHeight="520px"
                  placeholder={`Write your ${language} solution here, or open "View AC on CF" above and paste your accepted code to click Optimize It...`}
                />

                {/* Bottom Action Bar */}
                <div className="px-4 py-3 border-t border-white/[0.065] bg-[#0b0b0f] flex flex-wrap items-center justify-between gap-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleOptimize()}
                      disabled={optimizing || code.trim().length < 10 || aiLimitReached}
                      title={
                        aiLimitReached
                          ? `Daily AI limit reached (${dailyPromptLimit}/${dailyPromptLimit})`
                          : `Uses 1 daily AI prompt (${dailyPromptsUsed}/${dailyPromptLimit} used today)`
                      }
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full btn-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      {optimizing ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>{optimizing ? "Optimizing..." : "Optimize It"}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => void handleCopyAndSubmit()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full btn-subtle text-[12.5px] font-medium cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" />
                      <span>Copy &amp; Submit on CF ↗</span>
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleForceSync()}
                    disabled={checkingVerdict}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#10b981]/12 hover:bg-[#10b981]/20 border border-[#10b981]/25 text-[12px] text-[#34d399] font-medium cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    <span>
                      {checkingVerdict ? "Checking CF..." : "Check Verdict"}
                    </span>
                  </button>
                </div>
              </div>

              {submitNotice && (
                <div className="rounded-xl bg-white/[0.03] border border-white/[0.09] px-4 py-2.5 text-[12.5px] text-[#d4d4d8]">
                  {submitNotice}
                </div>
              )}

              {verdictNotice && (
                <div className="rounded-xl bg-[#10b981]/10 border border-[#10b981]/25 px-4 py-2.5 text-[12.5px] text-[#34d399]">
                  {verdictNotice}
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
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-[11.5px] font-medium border ${
                        review.verdict === "Already optimal"
                          ? "bg-[#10b981]/12 border-[#10b981]/30 text-[#34d399]"
                          : review.verdict === "Major speedup possible"
                            ? "bg-[#f59e0b]/12 border-[#f59e0b]/30 text-[#fbbf24]"
                            : "bg-[#38bdf8]/12 border-[#38bdf8]/30 text-[#38bdf8]"
                      }`}
                    >
                      {review.verdict}
                    </span>
                  </div>

                  {/* Complexity Comparison */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="rounded-xl bg-[#09090c] border border-white/[0.07] p-3.5">
                      <div className="text-[11px] uppercase tracking-wider text-[#71717a] mb-1">
                        Your Current Code
                      </div>
                      <div className="font-mono text-[12.5px] text-[#d4d4d8]">
                        {review.currentComplexity}
                      </div>
                    </div>
                    <div className="rounded-xl bg-[#09090c] border border-[#10b981]/25 p-3.5">
                      <div className="text-[11px] uppercase tracking-wider text-[#34d399] mb-1">
                        Optimized Version
                      </div>
                      <div className="font-mono text-[12.5px] text-[#fafafa]">
                        {review.optimizedComplexity}
                      </div>
                    </div>
                  </div>

                  <p className="text-[13.5px] leading-[22px] text-[#d4d4d8]">
                    {review.summary}
                  </p>

                  {review.improvements.length > 0 && (
                    <ul className="space-y-1.5 text-[12.5px] text-[#a1a1aa]">
                      {review.improvements.map((imp, idx) => (
                        <li key={idx} className="flex items-start gap-2">
                          <span className="text-[#fafafa] mt-0.5">•</span>
                          <span>{imp}</span>
                        </li>
                      ))}
                    </ul>
                  )}

                  {/* Optimized Code Block */}
                  <div className="rounded-xl bg-[#09090c] border border-white/[0.08] overflow-hidden">
                    <div className="px-3.5 py-2 border-b border-white/[0.06] flex items-center justify-between gap-2">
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
                            void navigator.clipboard.writeText(
                              review.optimizedCode
                            );
                            setCopiedOptimized(true);
                            setTimeout(() => setCopiedOptimized(false), 1500);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] text-[11.5px] text-[#d4d4d8] cursor-pointer"
                        >
                          {copiedOptimized ? (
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
                      maxHeight="520px"
                    />
                  </div>
                </section>
              )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}

export default function SolvedCodeLabPage() {
  return (
    <Suspense
      fallback={
        <div className="h-screen w-full bg-[#050507] flex items-center justify-center text-[#71717a] text-[13px]">
          Loading Code Lab...
        </div>
      }
    >
      <SolvedWorkspaceInner />
    </Suspense>
  );
}
