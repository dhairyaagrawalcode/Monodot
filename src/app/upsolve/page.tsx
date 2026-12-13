"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  Bookmark,
  Code2,
  Eye,
  EyeOff,
  Lightbulb,
  Plus,
  Trash2,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useMonodot } from "@/context/monodot-context";

type FilterMode = "all" | "todo" | "solved";

function parseCodeforcesInput(raw: string): {
  problemId: string;
  url: string;
} | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  // Match Codeforces URLs:
  // https://codeforces.com/problemset/problem/1992/D
  // https://codeforces.com/contest/1992/problem/D
  const problemsetMatch = trimmed.match(
    /codeforces\.com\/problemset\/problem\/(\d+)\/([A-Za-z0-9]+)/i
  );
  if (problemsetMatch) {
    const cid = problemsetMatch[1];
    const idx = problemsetMatch[2].toUpperCase();
    return {
      problemId: `${cid}${idx}`,
      url: `https://codeforces.com/contest/${cid}/problem/${idx}`,
    };
  }

  const contestMatch = trimmed.match(
    /codeforces\.com\/(?:contest|gym)\/(\d+)\/problem\/([A-Za-z0-9]+)/i
  );
  if (contestMatch) {
    const cid = contestMatch[1];
    const idx = contestMatch[2].toUpperCase();
    return {
      problemId: `${cid}${idx}`,
      url: `https://codeforces.com/contest/${cid}/problem/${idx}`,
    };
  }

  // Match plain problem IDs like "1992D", "1992 D", "1984C1"
  const idMatch = trimmed.match(/^(\d{2,5})\s*([A-Za-z]\d?)$/);
  if (idMatch) {
    const cid = idMatch[1];
    const idx = idMatch[2].toUpperCase();
    return {
      problemId: `${cid}${idx}`,
      url: `https://codeforces.com/contest/${cid}/problem/${idx}`,
    };
  }

  return null;
}

export default function BookmarksPage() {
  const router = useRouter();
  const {
    analytics,
    bookmarks,
    settings,
    updateSettings,
    addBookmark,
    removeBookmark,
    updateBookmarkNote,
    setDraftPrompt,
  } = useMonodot();

  const [filter, setFilter] = useState<FilterMode>("all");
  const [revealedIds, setRevealedIds] = useState<Record<string, boolean>>({});
  const [inputLinkOrId, setInputLinkOrId] = useState("");
  const [inputName, setInputName] = useState("");
  const [inputNote, setInputNote] = useState("");
  const [formError, setFormError] = useState<string | null>(null);

  const solvedSet = useMemo(
    () => new Set(analytics.solvedProblemIds.map((id) => id.toUpperCase())),
    [analytics.solvedProblemIds]
  );

  const enriched = useMemo(
    () =>
      bookmarks.map((b) => ({
        ...b,
        nowSolved: solvedSet.has(b.problemId.toUpperCase()),
      })),
    [bookmarks, solvedSet]
  );

  const todoCount = enriched.filter((i) => !i.nowSolved).length;
  const solvedCount = enriched.filter((i) => i.nowSolved).length;

  const filtered = useMemo(() => {
    if (filter === "todo") return enriched.filter((i) => !i.nowSolved);
    if (filter === "solved") return enriched.filter((i) => i.nowSolved);
    return enriched;
  }, [filter, enriched]);

  const handleAddBookmark = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    const parsed = parseCodeforcesInput(inputLinkOrId);
    if (!parsed) {
      setFormError(
        "Enter a Codeforces problem ID (like 1992D) or paste a Codeforces problem URL."
      );
      return;
    }

    addBookmark({
      problemId: parsed.problemId,
      name: inputName.trim() || `Codeforces ${parsed.problemId}`,
      tags: [],
      url: parsed.url,
      note: inputNote.trim() || undefined,
    });

    setInputLinkOrId("");
    setInputName("");
    setInputNote("");
  };

  const handleGetHint = (item: (typeof enriched)[number]) => {
    setDraftPrompt(
      `Give me a simple step-by-step hint (no code spoilers) and a short study guide for Codeforces ${item.problemId} (${item.name}).`
    );
    router.push("/coach");
  };

  const tabs: { id: FilterMode; label: string }[] = [
    { id: "all", label: `All (${enriched.length})` },
    { id: "todo", label: `To Do (${todoCount})` },
    { id: "solved", label: `Solved ✓ (${solvedCount})` },
  ];

  return (
    <AppShell
      topBarLeft={
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="text-[14.5px] font-semibold text-[#fafafa] tracking-[-0.015em]">
            Bookmarks
          </h1>
          <span className="text-white/15">·</span>
          <span className="text-[12px] text-[#71717a] truncate">
            {enriched.length} saved{" "}
            {enriched.length === 1 ? "problem" : "problems"}
          </span>
        </div>
      }
    >
      <div className="flex-1 overflow-y-auto px-6 py-6">
        <div className="max-w-[960px] mx-auto space-y-6">
          {/* Manual Add Bookmark Bar */}
          <form
            onSubmit={handleAddBookmark}
            className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-4 space-y-3"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-[13.5px] font-semibold text-[#fafafa]">
                Save a Codeforces problem
              </div>
              <span className="text-[11.5px] text-[#71717a]">
                Paste a link or type an ID like 1992D
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5">
              <input
                type="text"
                value={inputLinkOrId}
                onChange={(e) => {
                  setInputLinkOrId(e.target.value);
                  if (formError) setFormError(null);
                }}
                placeholder="ID (1992D) or CF link"
                className="sm:col-span-4 rounded-xl bg-[#09090b] border border-white/[0.09] focus:border-white/25 px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
              />
              <input
                type="text"
                value={inputName}
                onChange={(e) => setInputName(e.target.value)}
                placeholder="Name (optional)"
                className="sm:col-span-3 rounded-xl bg-[#09090b] border border-white/[0.09] focus:border-white/25 px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
              />
              <input
                type="text"
                value={inputNote}
                onChange={(e) => setInputNote(e.target.value)}
                placeholder="Note (optional)"
                className="sm:col-span-3 rounded-xl bg-[#09090b] border border-white/[0.09] focus:border-white/25 px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
              />
              <button
                type="submit"
                disabled={!inputLinkOrId.trim()}
                className="sm:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl btn-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-40"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Add</span>
              </button>
            </div>

            {formError && (
              <p className="text-[12px] text-[#fb7185]">{formError}</p>
            )}
          </form>

          {/* Filter Bar + Hide Tags Toggle */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="inline-flex p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08]">
              {tabs.map((tab) => {
                const active = filter === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFilter(tab.id)}
                    className={`relative px-3.5 py-1.5 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                      active
                        ? "text-[#fafafa]"
                        : "text-[#71717a] hover:text-[#d4d4d8]"
                    }`}
                  >
                    {active && (
                      <motion.span
                        layoutId="bookmark-filter-pill"
                        transition={{
                          type: "spring",
                          stiffness: 420,
                          damping: 32,
                        }}
                        className="absolute inset-0 rounded-lg bg-white/[0.09] border border-white/[0.12]"
                      />
                    )}
                    <span className="relative z-10">{tab.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() =>
                updateSettings({ spoilerShield: !settings.spoilerShield })
              }
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.04] border border-white/[0.08] hover:border-white/25 text-[12px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors cursor-pointer"
            >
              {settings.spoilerShield ? (
                <EyeOff className="w-3.5 h-3.5" />
              ) : (
                <Eye className="w-3.5 h-3.5" />
              )}
              <span>Hide tags: {settings.spoilerShield ? "On" : "Off"}</span>
            </button>
          </div>

          {/* Saved Bookmarks List */}
          <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] overflow-hidden">
            {filtered.length === 0 ? (
              <div className="px-6 py-16 text-center space-y-2">
                <div className="w-10 h-10 rounded-xl bg-white/[0.04] border border-white/[0.08] flex items-center justify-center mx-auto text-[#71717a]">
                  <Bookmark className="w-4 h-4" />
                </div>
                <div className="text-[14.5px] font-medium text-[#fafafa]">
                  {enriched.length === 0
                    ? "No bookmarks yet"
                    : "Nothing in this filter"}
                </div>
                <p className="text-[13px] text-[#71717a] max-w-md mx-auto">
                  {enriched.length === 0
                    ? "Paste any Codeforces problem above, or click the bookmark icon on problems in Today or My Progress to save them here."
                    : "Try switching to All to see your other saved problems."}
                </p>
              </div>
            ) : (
              <div className="divide-y divide-white/[0.055]">
                {filtered.map((item) => {
                  const hasMeta = Boolean(item.rating || item.tags.length > 0);
                  const showMeta =
                    !settings.spoilerShield ||
                    item.nowSolved ||
                    revealedIds[item.problemId];
                  return (
                    <div
                      key={item.problemId}
                      className="px-5 py-4 flex flex-wrap items-center justify-between gap-4 hover:bg-white/[0.02] transition-colors"
                    >
                      <div className="space-y-1.5 min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="text-[14.5px] font-medium text-[#fafafa]">
                            {item.name}
                          </span>
                          <span className="font-mono text-[11.5px] text-[#71717a]">
                            {item.problemId}
                          </span>
                          {item.nowSolved ? (
                            <span className="px-2 py-0.5 rounded-md bg-[#10b981]/12 border border-[#10b981]/25 text-[11px] text-[#34d399] font-medium">
                              Solved ✓
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] text-[11px] text-[#a1a1aa]">
                              Saved
                            </span>
                          )}
                        </div>

                        {hasMeta && (
                          <div className="text-[12px] text-[#71717a]">
                            {showMeta ? (
                              <span className="text-[#a1a1aa]">
                                {item.rating ? `Rating ${item.rating}` : ""}
                                {item.rating && item.tags.length > 0 ? " · " : ""}
                                {item.tags.slice(0, 3).join(", ")}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() =>
                                  setRevealedIds((p) => ({
                                    ...p,
                                    [item.problemId]: true,
                                  }))
                                }
                                className="inline-flex items-center gap-1 text-[#71717a] hover:text-[#fafafa] cursor-pointer"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Show rating &amp; tags</span>
                              </button>
                            )}
                          </div>
                        )}

                        <input
                          type="text"
                          value={item.note ?? ""}
                          onChange={(e) =>
                            updateBookmarkNote(item.problemId, e.target.value)
                          }
                          placeholder="Add a note for yourself..."
                          className="w-full max-w-md bg-transparent border-0 p-0 text-[12px] text-[#a1a1aa] placeholder:text-[#52525b] focus:outline-none focus:text-[#fafafa]"
                        />
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {!item.nowSolved && (
                          <button
                            type="button"
                            onClick={() => handleGetHint(item)}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-subtle text-[12px] font-medium cursor-pointer"
                          >
                            <Lightbulb className="w-3.5 h-3.5 text-[#a1a1aa]" />
                            <span>Get a Hint</span>
                          </button>
                        )}
                        <Link
                          href={`/solve/${encodeURIComponent(item.problemId)}?name=${encodeURIComponent(item.name)}${item.rating ? `&rating=${item.rating}` : ""}&from=bookmarks`}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-subtle text-[12px] font-medium"
                        >
                          <Code2 className="w-3.5 h-3.5 text-[#a1a1aa]" />
                          <span>Code</span>
                        </Link>
                        <a
                          href={item.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className={`px-3.5 py-1.5 rounded-full text-[12px] font-semibold ${
                            item.nowSolved ? "btn-subtle" : "btn-white"
                          }`}
                        >
                          {item.nowSolved ? "Open ↗" : "Solve ↗"}
                        </a>
                        <button
                          type="button"
                          onClick={() => removeBookmark(item.problemId)}
                          title="Remove bookmark"
                          aria-label="Remove bookmark"
                          className="w-8 h-8 rounded-full text-[#71717a] hover:text-[#fb7185] hover:bg-white/[0.05] flex items-center justify-center transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
