"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bug,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Lightbulb,
  Mail,
  MessageSquare,
  RefreshCw,
  Sparkles,
  X,
} from "lucide-react";
import { useMonodot } from "@/context/monodot-context";
import { SupportTicket, SupportTicketCategory } from "@/types/monodot";

export type HelpModalTab = "issue" | "faq" | "changelog";

const FAQS = [
  {
    q: "Why does my Today chat reset every midnight?",
    a: "Monodot is built for focused daily practice instead of cluttered chat history. Every night at 12:00 AM in your timezone, Today starts fresh and remembers yesterday's problems so you never get repeats.",
  },
  {
    q: "How does Codeforces handle verification work?",
    a: "On the Connect page, you temporarily paste a one-time code (like monodot-verify-xxxxxx) into your Codeforces First Name or Organization field. Monodot checks the public Codeforces API to prove you own the account — you can remove the code right after.",
  },
  {
    q: "How do I hide problem ratings and topic tags?",
    a: "Click 'Hide tags: On' inside the Today chat box, on the Bookmarks page, or inside Settings → Practice Style. You can still reveal tags on any individual problem with one click.",
  },
  {
    q: "Why didn't my latest Codeforces solve show up yet?",
    a: "Click the small refresh icon next to your handle in the bottom-left sidebar (or press ⌘K → Refresh my Codeforces solves) to pull your latest submissions from Codeforces.",
  },
  {
    q: "Is Monodot really free?",
    a: "Yes — Monodot is 100% free for Codeforces learners, powered by the public Codeforces API and free-tier AI.",
  },
];

const CHANGELOG_ITEMS = [
  {
    version: "v1.0",
    title: "Guided Hints & Solve Stopwatch",
    detail:
      "Every recommended problem in Today includes a built-in timer and 3-step non-spoiler hints.",
  },
  {
    version: "v1.0",
    title: "5-Tab My Progress Analytics",
    detail:
      "Full 12-month submission heatmap, rating & performance curve, topic balance radar, speed vs target pace, and verdicts breakdown.",
  },
  {
    version: "v1.0",
    title: "Manual Bookmarks & Notes",
    detail:
      "Save any Codeforces problem by URL, ID, or 1-click bookmark icon and track your personal notes.",
  },
];

export function HelpFeedbackModal() {
  const pathname = usePathname();
  const { profile, submitSupportTicket, startProductTour } = useMonodot();

  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<HelpModalTab>("issue");
  const [category, setCategory] = useState<SupportTicketCategory>("bug");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [includeContext, setIncludeContext] = useState(true);
  const [submittedTicket, setSubmittedTicket] = useState<SupportTicket | null>(
    null
  );
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);

  useEffect(() => {
    const onOpen = (e: Event) => {
      const detail = (e as CustomEvent<{ tab?: HelpModalTab }>).detail;
      setTab(detail?.tab ?? "issue");
      setSubmittedTicket(null);
      setOpen(true);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("monodot:open-help", onOpen);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("monodot:open-help", onOpen);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim() || !description.trim()) return;
    const ticket = submitSupportTicket({
      category,
      subject: subject.trim(),
      description: description.trim(),
      pagePath: includeContext ? pathname || "/" : "Not shared",
      handle: includeContext ? profile.handle : "Anonymous",
      email: includeContext ? profile.googleEmail : "Not shared",
    });
    setSubmittedTicket(ticket);
    setSubject("");
    setDescription("");
  };

  const categories: {
    id: SupportTicketCategory;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: "bug", label: "Bug Report", icon: Bug },
    { id: "feature", label: "Feature Idea", icon: Lightbulb },
    { id: "sync", label: "CF Sync", icon: RefreshCw },
    { id: "other", label: "Other", icon: MessageSquare },
  ];

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[110] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Help and Feedback"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 6 }}
            transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[560px] max-h-[85vh] rounded-2xl bg-[#101014] border border-white/[0.12] shadow-[0_36px_100px_rgba(0,0,0,0.9)] flex flex-col overflow-hidden"
          >
            {/* Header */}
            <div className="px-5 py-4 border-b border-white/[0.07] flex items-center justify-between gap-4">
              <div className="flex items-center gap-2">
                <HelpCircle className="w-4 h-4 text-[#a1a1aa]" />
                <h2 className="text-[14.5px] font-semibold text-[#fafafa]">
                  Help &amp; Support
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close help modal"
                className="w-7 h-7 rounded-lg text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* 3 Tabs */}
            <div className="px-5 pt-3 border-b border-white/[0.06] flex items-center gap-1">
              {(
                [
                  { id: "issue", label: "Report an Issue" },
                  { id: "faq", label: "Help & FAQ" },
                  { id: "changelog", label: "What's New" },
                ] as { id: HelpModalTab; label: string }[]
              ).map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setTab(t.id);
                    setSubmittedTicket(null);
                  }}
                  className={`px-3 py-2 text-[12.5px] font-medium border-b-2 transition-colors cursor-pointer ${
                    tab === t.id
                      ? "border-[#fafafa] text-[#fafafa]"
                      : "border-transparent text-[#71717a] hover:text-[#d4d4d8]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5">
              {/* TAB 1: REPORT AN ISSUE */}
              {tab === "issue" && (
                <>
                  {submittedTicket ? (
                    <div className="py-8 text-center space-y-4">
                      <div className="w-11 h-11 rounded-full bg-[#10b981]/15 border border-[#10b981]/30 flex items-center justify-center mx-auto">
                        <CheckCircle2 className="w-5 h-5 text-[#34d399]" />
                      </div>
                      <div className="space-y-1">
                        <div className="text-[16px] font-semibold text-[#fafafa]">
                          Issue received ({submittedTicket.code})
                        </div>
                        <p className="text-[13px] text-[#a1a1aa] max-w-sm mx-auto">
                          Thanks for letting us know! Your report has been
                          logged for the Monodot team.
                        </p>
                      </div>
                      <div className="flex items-center justify-center gap-2 pt-2">
                        <button
                          type="button"
                          onClick={() => setSubmittedTicket(null)}
                          className="px-4 py-2 rounded-xl btn-subtle text-[12.5px] font-medium cursor-pointer"
                        >
                          Submit Another
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpen(false)}
                          className="px-4 py-2 rounded-xl btn-white text-[12.5px] font-semibold cursor-pointer"
                        >
                          Done
                        </button>
                      </div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit} className="space-y-4">
                      <div className="space-y-2">
                        <label className="text-[12px] font-medium text-[#a1a1aa]">
                          What kind of issue is this?
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {categories.map((c) => {
                            const Icon = c.icon;
                            const active = category === c.id;
                            return (
                              <button
                                key={c.id}
                                type="button"
                                onClick={() => setCategory(c.id)}
                                className={`px-2.5 py-2 rounded-xl border text-[12px] font-medium flex items-center justify-center gap-1.5 transition-colors cursor-pointer ${
                                  active
                                    ? "bg-white/[0.1] border-white/[0.24] text-[#fafafa]"
                                    : "bg-white/[0.02] border-white/[0.07] text-[#a1a1aa] hover:text-[#fafafa]"
                                }`}
                              >
                                <Icon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{c.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[12px] font-medium text-[#a1a1aa]">
                          Short summary
                        </label>
                        <input
                          type="text"
                          required
                          value={subject}
                          onChange={(e) => setSubject(e.target.value)}
                          placeholder="e.g. Rating chart didn't load after syncing"
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-white/30 px-3.5 py-2.5 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <label className="text-[12px] font-medium text-[#a1a1aa]">
                          Details
                        </label>
                        <textarea
                          rows={4}
                          required
                          value={description}
                          onChange={(e) => setDescription(e.target.value)}
                          placeholder="Tell us what happened or what you'd like to see improved..."
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-white/30 p-3 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none resize-none"
                        />
                      </div>

                      <label className="flex items-center gap-2.5 text-[12px] text-[#a1a1aa] cursor-pointer select-none">
                        <input
                          type="checkbox"
                          checked={includeContext}
                          onChange={(e) => setIncludeContext(e.target.checked)}
                          className="rounded border-white/20 bg-[#09090b] accent-white"
                        />
                        <span>
                          Attach current page (
                          <code className="font-mono text-[#d4d4d8]">
                            {pathname}
                          </code>
                          ) &amp; handle (
                          <code className="font-mono text-[#d4d4d8]">
                            {profile.handle}
                          </code>
                          ) to help us debug faster
                        </span>
                      </label>

                      <div className="flex items-center justify-between gap-3 pt-2 border-t border-white/[0.06]">
                        <a
                          href="mailto:usemonodot.dev@gmail.com?subject=Monodot%20Support"
                          className="inline-flex items-center gap-1.5 text-[12px] text-[#71717a] hover:text-[#fafafa] transition-colors"
                        >
                          <Mail className="w-3.5 h-3.5" />
                          <span>usemonodot.dev@gmail.com</span>
                        </a>
                        <button
                          type="submit"
                          disabled={!subject.trim() || !description.trim()}
                          className="px-4 py-2 rounded-xl btn-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-40"
                        >
                          Submit Issue
                        </button>
                      </div>
                    </form>
                  )}
                </>
              )}

              {/* TAB 2: HELP & FAQ */}
              {tab === "faq" && (
                <div className="space-y-4">
                  <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                    {FAQS.map((item, idx) => {
                      const expanded = openFaqIdx === idx;
                      return (
                        <div key={item.q} className="py-3">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenFaqIdx(expanded ? null : idx)
                            }
                            className="w-full flex items-center justify-between gap-3 text-left text-[13.5px] font-medium text-[#fafafa] cursor-pointer"
                          >
                            <span>{item.q}</span>
                            <ChevronDown
                              className={`w-4 h-4 text-[#71717a] shrink-0 transition-transform ${
                                expanded ? "rotate-180" : ""
                              }`}
                            />
                          </button>
                          {expanded && (
                            <p className="text-[12.5px] leading-[20px] text-[#a1a1aa] mt-2 pr-6">
                              {item.a}
                            </p>
                          )}
                        </div>
                      );
                    })}
                  </div>

                  {/* Keyboard Shortcuts */}
                  <div className="rounded-xl bg-[#09090b] border border-white/[0.07] p-3.5 flex flex-wrap items-center justify-between gap-3 text-[12px]">
                    <span className="text-[#a1a1aa]">
                      Quick Search anywhere in Monodot
                    </span>
                    <kbd className="px-2 py-0.5 rounded bg-white/[0.06] border border-white/[0.1] font-mono text-[11px] text-[#fafafa]">
                      ⌘K / Ctrl+K
                    </kbd>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 text-[12px] text-[#71717a] pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        setOpen(false);
                        startProductTour();
                      }}
                      className="text-[#a1a1aa] hover:text-[#fafafa] cursor-pointer"
                    >
                      Replay Website Tour ↗
                    </button>
                    <button
                      type="button"
                      onClick={() => setTab("issue")}
                      className="text-[#38bdf8] hover:text-white cursor-pointer"
                    >
                      Raise an issue →
                    </button>
                  </div>
                </div>
              )}

              {/* TAB 3: WHAT'S NEW */}
              {tab === "changelog" && (
                <div className="space-y-3">
                  {CHANGELOG_ITEMS.map((item) => (
                    <div
                      key={item.title}
                      className="rounded-xl bg-[#09090b] border border-white/[0.07] p-4 space-y-1"
                    >
                      <div className="flex items-center gap-2">
                        <Sparkles className="w-3.5 h-3.5 text-[#38bdf8]" />
                        <span className="text-[13.5px] font-semibold text-[#fafafa]">
                          {item.title}
                        </span>
                        <span className="px-1.5 py-0.5 rounded bg-white/[0.05] font-mono text-[10px] text-[#a1a1aa]">
                          {item.version}
                        </span>
                      </div>
                      <p className="text-[12.5px] leading-[19px] text-[#a1a1aa]">
                        {item.detail}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function triggerHelpModal(tab: HelpModalTab = "issue") {
  if (typeof window !== "undefined") {
    window.dispatchEvent(
      new CustomEvent("monodot:open-help", { detail: { tab } })
    );
  }
}
