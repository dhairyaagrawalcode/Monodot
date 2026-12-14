"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  BarChart3,
  Bookmark,
  Bug,
  Code2,
  Coffee,
  EyeOff,
  GitBranch,
  HelpCircle,
  Home,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
  UserCheck,
} from "lucide-react";
import { useMonodot } from "@/context/monodot-context";
import { triggerHelpModal } from "@/components/help-feedback-modal";
import { triggerCoffeeModal } from "@/components/support-coffee-modal";

interface CommandItem {
  id: string;
  group: "Go to" | "Ask Coach" | "Quick Actions";
  label: string;
  hint: string;
  icon: React.ComponentType<{ className?: string }>;
  onSelect: () => void;
}

export function CommandPalette() {
  const router = useRouter();
  const {
    hydrated,
    isDeviceLoggedIn,
    onboardingStage,
    accountSuspended,
    adminConfig,
    settings,
    updateSettings,
    syncCodeforcesNow,
    setDraftPrompt,
    clearTodaysDesk,
  } = useMonodot();

  const canUsePalette =
    hydrated &&
    isDeviceLoggedIn &&
    onboardingStage === "none" &&
    !accountSuspended.suspended &&
    !adminConfig.maintenanceMode;

  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [selectedIdx, setSelectedIdx] = useState(0);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (!canUsePalette) {
      setOpen(false);
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setOpen((v) => !v);
      } else if (e.key === "Escape") {
        setOpen(false);
      }
    };
    const onCustomOpen = () => setOpen(true);

    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("monodot:open-command-palette", onCustomOpen);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("monodot:open-command-palette", onCustomOpen);
    };
  }, [canUsePalette]);

  useEffect(() => {
    if (open) {
      setQuery("");
      setSelectedIdx(0);
      setTimeout(() => inputRef.current?.focus(), 20);
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const items = useMemo<CommandItem[]>(
    () => [
      {
        id: "nav-coach",
        group: "Go to",
        label: "Today (Daily Coach)",
        hint: "Practice",
        icon: Sparkles,
        onSelect: () => router.push("/coach"),
      },
      {
        id: "nav-roadmap",
        group: "Go to",
        label: "Beginner CP Roadmap & Flowchart",
        hint: "Guide",
        icon: GitBranch,
        onSelect: () => router.push("/roadmap"),
      },
      {
        id: "nav-analysis",
        group: "Go to",
        label: "My Progress (Contests & Topics)",
        hint: "Stats",
        icon: BarChart3,
        onSelect: () => router.push("/analysis"),
      },
      {
        id: "nav-solved",
        group: "Go to",
        label: "Solved & Code Lab",
        hint: "Code",
        icon: Code2,
        onSelect: () => router.push("/solved"),
      },
      {
        id: "nav-upsolve",
        group: "Go to",
        label: "Bookmarks (Saved Problems)",
        hint: "Saved",
        icon: Bookmark,
        onSelect: () => router.push("/upsolve"),
      },
      {
        id: "nav-settings",
        group: "Go to",
        label: "Settings",
        hint: "Goals",
        icon: Settings,
        onSelect: () => router.push("/settings"),
      },
      {
        id: "nav-verify",
        group: "Go to",
        label: "Switch Codeforces Handle",
        hint: "Account",
        icon: UserCheck,
        onSelect: () => router.push("/login"),
      },
      {
        id: "nav-home",
        group: "Go to",
        label: "Home Page",
        hint: "About",
        icon: Home,
        onSelect: () => router.push("/"),
      },
      {
        id: "coach-chill",
        group: "Ask Coach",
        label: "Give me 2 easy problems today (low energy)",
        hint: "20 min",
        icon: Sparkles,
        onSelect: () => {
          setDraftPrompt(
            "Give me 2 normal chill problems today as I am not feeling good"
          );
          router.push("/coach");
        },
      },
      {
        id: "coach-contest",
        group: "Ask Coach",
        label: "Explain what I missed in my last contest",
        hint: "Study Plan",
        icon: Sparkles,
        onSelect: () => {
          setDraftPrompt(
            "Today's contest didn't go well — tell me what topics I need to study and give me the best docs/videos + practice problems"
          );
          router.push("/coach");
        },
      },
      {
        id: "act-sync",
        group: "Quick Actions",
        label: "Refresh my Codeforces solves now",
        hint: "Sync",
        icon: RefreshCw,
        onSelect: () => void syncCodeforcesNow(),
      },
      {
        id: "act-spoiler",
        group: "Quick Actions",
        label: settings.spoilerShield
          ? "Show problem tags & ratings"
          : "Hide problem tags & ratings",
        hint: settings.spoilerShield ? "Hidden" : "Visible",
        icon: EyeOff,
        onSelect: () =>
          updateSettings({ spoilerShield: !settings.spoilerShield }),
      },
      {
        id: "act-reset-desk",
        group: "Quick Actions",
        label: "Start a fresh chat for today",
        hint: "Reset",
        icon: Sparkles,
        onSelect: () => {
          clearTodaysDesk();
          router.push("/coach");
        },
      },
      {
        id: "act-report-issue",
        group: "Quick Actions",
        label: "Report a bug or raise an issue",
        hint: "Support",
        icon: Bug,
        onSelect: () => triggerHelpModal("issue"),
      },
      {
        id: "act-help-faq",
        group: "Quick Actions",
        label: "Open Help & FAQ",
        hint: "Docs",
        icon: HelpCircle,
        onSelect: () => triggerHelpModal("faq"),
      },
      {
        id: "act-buy-coffee",
        group: "Quick Actions",
        label: "Buy Me a Coffee — Support Monodot",
        hint: "Support",
        icon: Coffee,
        onSelect: () => triggerCoffeeModal(),
      },
    ],
    [
      clearTodaysDesk,
      router,
      setDraftPrompt,
      settings.spoilerShield,
      syncCodeforcesNow,
      updateSettings,
    ]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return items;
    return items.filter(
      (it) =>
        it.label.toLowerCase().includes(q) ||
        it.group.toLowerCase().includes(q) ||
        it.hint.toLowerCase().includes(q)
    );
  }, [items, query]);

  const execute = (item: CommandItem) => {
    setOpen(false);
    item.onSelect();
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelectedIdx((prev) =>
        filtered.length ? (prev + 1) % filtered.length : 0
      );
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelectedIdx((prev) =>
        filtered.length ? (prev - 1 + filtered.length) % filtered.length : 0
      );
    } else if (e.key === "Enter" && filtered[selectedIdx]) {
      e.preventDefault();
      execute(filtered[selectedIdx]);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.14 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[100] bg-black/70 backdrop-blur-sm flex items-start justify-center pt-[14vh] px-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Quick Search"
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: -6 }}
            transition={{ duration: 0.16, ease: [0.16, 1, 0.3, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[540px] rounded-2xl bg-[#111114] border border-white/[0.12] shadow-[0_32px_90px_rgba(0,0,0,0.85)] overflow-hidden"
          >
            <div className="px-4 py-3.5 border-b border-white/[0.07] flex items-center gap-3">
              <Search className="w-4 h-4 text-[#71717a] shrink-0" />
              <input
                ref={inputRef}
                type="text"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSelectedIdx(0);
                }}
                onKeyDown={handleKeyDown}
                placeholder="Search pages, practice ideas, or actions..."
                className="flex-1 bg-transparent border-0 p-0 text-[14px] text-[#fafafa] placeholder:text-[#71717a] focus:ring-0 focus:outline-none"
              />
              <kbd className="px-1.5 py-0.5 rounded bg-white/[0.06] border border-white/[0.08] font-mono text-[10px] text-[#a1a1aa]">
                ESC
              </kbd>
            </div>

            <div className="max-h-[340px] overflow-y-auto p-2 space-y-1">
              {filtered.length === 0 ? (
                <div className="py-10 text-center text-[13px] text-[#71717a]">
                  Nothing found for &ldquo;{query}&rdquo;
                </div>
              ) : (
                filtered.map((item, idx) => {
                  const Icon = item.icon;
                  const active = idx === selectedIdx;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onMouseEnter={() => setSelectedIdx(idx)}
                      onClick={() => execute(item)}
                      className={`w-full px-3 py-2.5 rounded-xl flex items-center justify-between gap-3 text-left transition-colors cursor-pointer ${
                        active
                          ? "bg-white/[0.09] text-[#fafafa]"
                          : "text-[#a1a1aa] hover:text-[#fafafa]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? "text-[#fafafa]" : "text-[#71717a]"
                          }`}
                        />
                        <span className="text-[13px] font-medium truncate">
                          {item.label}
                        </span>
                      </div>
                      <span className="text-[11.5px] text-[#71717a] shrink-0">
                        {item.hint}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function triggerCommandPalette() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("monodot:open-command-palette"));
  }
}
