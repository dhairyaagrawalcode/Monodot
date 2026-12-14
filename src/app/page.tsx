"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  BarChart3,
  Bookmark,
  BookOpen,
  Check,
  CheckCircle2,
  Circle,
  EyeOff,
  Lock,
  PlayCircle,
  Settings,
  Sparkles,
} from "lucide-react";
import { MonodotMark } from "@/components/app-shell";
import { triggerHelpModal } from "@/components/help-feedback-modal";
import { triggerCoffeeModal } from "@/components/support-coffee-modal";
import { LandingBackground } from "@/components/landing-background";
import { useMonodot } from "@/context/monodot-context";

type HeroTab = "today" | "contest" | "topics";

const MOOD_PRESETS = {
  easy: {
    label: "Take it easy",
    sub: "2 simple problems",
    quote: `"Not feeling great today" → 2 confidence-building problems`,
    detail: "Rating 1200–1300 · ~20 minutes",
    prompt: "Give me 2 normal easy problems today as I am not feeling good",
  },
  push: {
    label: "Push my rating",
    sub: "3 challenges",
    quote: `"Ready to focus" → 3 problems aimed at your next rank`,
    detail: "Rating 1400–1600 · DP, Trees & Greedy",
    prompt: "Give me 3 strong problems to help me reach 1600 Expert",
  },
  contest: {
    label: "Fix last contest",
    sub: "Learn + Retry",
    quote: `"Last round was rough" → Exact topics to learn & retry`,
    detail: "Best short video or guide + matching practice",
    prompt:
      "My last contest didn't go well. Tell me what topics to learn and give me practice problems.",
  },
} as const;

const STUDY_CARDS = [
  {
    title: "Bitwise & XOR Tricks",
    rating: "1300 – 1600",
    links: [
      {
        label: "CP-Algorithms",
        href: "https://cp-algorithms.com/algebra/bit-manipulation.html",
      },
      {
        label: "YouTube",
        href: "https://www.youtube.com/results?search_query=Codeforces+Bitwise+XOR+tricks",
      },
    ],
  },
  {
    title: "Dynamic Programming on Trees",
    rating: "1500 – 1900",
    links: [
      { label: "USACO Guide", href: "https://usaco.guide/gold/dp-trees" },
      { label: "Practice now", href: "/coach" },
    ],
  },
  {
    title: "Binary Search on Answer",
    rating: "1200 – 1600",
    links: [
      { label: "USACO Guide", href: "https://usaco.guide/silver/binary-search" },
      {
        label: "CP-Algorithms",
        href: "https://cp-algorithms.com/num_methods/binary_search.html",
      },
    ],
  },
  {
    title: "Greedy & Sorting Patterns",
    rating: "1300 – 1700",
    links: [
      { label: "USACO Guide", href: "https://usaco.guide/silver/greedy-sorting" },
      { label: "Practice now", href: "/coach" },
    ],
  },
];

export default function ProductLandingPage() {
  const router = useRouter();
  const { hydrated, isDeviceLoggedIn, setDraftPrompt } = useMonodot();
  const [heroTab, setHeroTab] = useState<HeroTab>("today");
  const [heroTagsRevealed, setHeroTagsRevealed] = useState(false);
  const [mood, setMood] = useState<keyof typeof MOOD_PRESETS>("easy");

  // If this device already has a connected Monodot account, redirect / -> /coach
  useEffect(() => {
    if (hydrated && isDeviceLoggedIn) {
      router.replace("/coach");
    }
  }, [hydrated, isDeviceLoggedIn, router]);

  if (hydrated && isDeviceLoggedIn) {
    return <div className="min-h-screen bg-[#050507]" />;
  }

  const activeMood = MOOD_PRESETS[mood];

  const handleTryMood = () => {
    setDraftPrompt(activeMood.prompt);
    router.push("/coach");
  };

  return (
    <div className="relative min-h-screen bg-[#050507] text-[#fafafa] overflow-x-clip">
      <LandingBackground />

      <div className="relative z-10 pt-14">
      {/* 1. CLEAN PUBLIC NAVBAR */}
      <header className="fixed top-0 inset-x-0 z-50 h-14 border-b border-white/[0.06] bg-[#050507]/80 backdrop-blur-xl">
        <div className="max-w-[1140px] mx-auto h-full px-6 flex items-center justify-between gap-4">
          <Link href="/" className="flex items-center gap-2.5">
            <MonodotMark className="w-6 h-6" />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#fafafa]">
              Monodot
            </span>
          </Link>

          <Link
            href="/login"
            className="px-4 py-1.5 rounded-full btn-white text-[12.5px] font-semibold"
          >
            Connect Codeforces
          </Link>
        </div>
      </header>

      {/* 2. HERO SECTION + INTERACTIVE LIVE PREVIEW */}
      <section className="max-w-[1100px] mx-auto px-6 pt-24 sm:pt-32 pb-24 flex flex-col items-center">
        <motion.h1
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.04 }}
          className="text-center text-[38px] sm:text-[56px] leading-[1.05] tracking-[-0.04em] font-semibold max-w-3xl mb-5"
        >
          <span className="block text-[#fafafa]">
            Know exactly what to solve
          </span>
          <span className="block text-[#71717a]">on Codeforces today.</span>
        </motion.h1>

        <motion.p
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.08 }}
          className="text-center text-[15.5px] sm:text-[17px] leading-[26px] text-[#a1a1aa] max-w-xl mb-8"
        >
          Tell Monodot how you feel or pick your last contest. Get fresh problems
          matched to your rating, step-by-step hints, and the best videos or
          guides — with a clean slate every morning.
        </motion.p>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.36, delay: 0.12 }}
          className="flex flex-wrap items-center justify-center gap-3 mb-16 sm:mb-20"
        >
          <Link
            href="/login"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-white text-[13.5px] font-semibold"
          >
            <span>Connect Codeforces</span>
            <ArrowRight className="w-4 h-4" />
          </Link>
          <Link
            href="/coach"
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-subtle text-[13.5px] font-medium"
          >
            <PlayCircle className="w-4 h-4 text-[#a1a1aa]" />
            <span>Try Demo Workspace</span>
          </Link>
        </motion.div>

        {/* Interactive App Preview (3 Plain-English Tabs) */}
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.16, ease: [0.16, 1, 0.3, 1] }}
          className="relative w-full rounded-[18px] bg-[#09090b]/95 border border-white/[0.1] shadow-[0_36px_100px_-20px_rgba(0,0,0,0.9)] overflow-hidden backdrop-blur-md"
        >
          <div
            aria-hidden="true"
            className="monodot-edge-sheen pointer-events-none absolute top-0 left-0 h-px w-[28%] z-20"
          />
          <div className="h-10 px-4 border-b border-white/[0.065] bg-[#0e0e11] grid grid-cols-[1fr_auto_1fr] items-center">
            <div className="flex items-center gap-1.5 justify-self-start">
              <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
              <span className="w-2.5 h-2.5 rounded-full bg-white/15" />
            </div>

            <div className="inline-flex items-center gap-1 p-0.5 rounded-lg bg-white/[0.04] border border-white/[0.07] justify-self-center">
              {(
                [
                  { id: "today", label: "Today" },
                  { id: "contest", label: "Last Contest" },
                  { id: "topics", label: "Topics" },
                ] as { id: HeroTab; label: string }[]
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHeroTab(tab.id)}
                  className={`relative px-3 py-0.5 rounded-md text-[11.5px] font-medium transition-colors cursor-pointer ${
                    heroTab === tab.id
                      ? "text-[#fafafa]"
                      : "text-[#71717a] hover:text-[#d4d4d8]"
                  }`}
                >
                  {heroTab === tab.id && (
                    <motion.span
                      layoutId="hero-preview-tab"
                      className="absolute inset-0 rounded-md bg-white/[0.1]"
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              ))}
            </div>

            <div className="text-[11px] text-[#a1a1aa] flex items-center gap-1.5 justify-self-end">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
              <span>Codeforces Synced</span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 min-h-[350px]">
            {/* Mini Sidebar */}
            <div className="hidden md:flex md:col-span-3 border-r border-white/[0.06] bg-[#070709] p-3.5 flex-col justify-between">
              <div className="space-y-4">
                <div className="flex items-center gap-2 px-1.5">
                  <MonodotMark className="w-6 h-6" />
                  <span className="text-[13px] font-semibold">Monodot</span>
                </div>
                <div className="space-y-0.5 text-[12.5px]">
                  {(
                    [
                      { id: "today", label: "Today", icon: Sparkles },
                      { id: "contest", label: "My Progress", icon: BarChart3 },
                      { id: "topics", label: "Bookmarks", icon: Bookmark },
                    ] as const
                  ).map((item) => {
                    const Icon = item.icon;
                    const active = heroTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setHeroTab(item.id)}
                        className={`w-full px-2.5 py-2 rounded-lg flex items-center gap-2 text-left transition-colors cursor-pointer ${
                          active
                            ? "bg-white/[0.08] text-[#fafafa] border border-white/[0.1]"
                            : "text-[#71717a] hover:text-[#d4d4d8] border border-transparent"
                        }`}
                      >
                        <Icon className="w-3.5 h-3.5" />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                  <div className="px-2.5 py-2 rounded-lg text-[#52525b] flex items-center gap-2">
                    <Settings className="w-3.5 h-3.5" />
                    <span>Settings</span>
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] font-mono text-[11px] text-[#a1a1aa] flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                <span>monodot_demo · 1380</span>
              </div>
            </div>

            {/* Interactive Preview Stage */}
            <div className="md:col-span-9 p-5 sm:p-6 bg-[#09090b]">
              <AnimatePresence mode="wait">
                {heroTab === "today" && (
                  <motion.div
                    key="today"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2.5">
                          <span className="text-[15.5px] font-semibold">
                            Your Problems for Today
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#10b981]/12 text-[11px] text-[#34d399]">
                            1 of 3 done
                          </span>
                        </div>
                        <p className="text-[12.5px] text-[#71717a] mt-0.5">
                          Goal: 1600 Expert · Resets fresh every midnight
                        </p>
                      </div>
                      <span className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-[11.5px] text-[#d4d4d8]">
                        Hide tags: On
                      </span>
                    </div>

                    <div className="rounded-xl bg-[#0e0e11] border border-white/[0.075] divide-y divide-white/[0.055]">
                      <div className="px-4 py-3 flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2.5">
                          <CheckCircle2 className="w-4 h-4 text-[#10b981]" />
                          <div>
                            <div className="text-[13.5px] font-medium text-[#fafafa]">
                              Secret Box{" "}
                              <span className="font-mono text-[11.5px] text-[#71717a]">
                                1985E
                              </span>
                            </div>
                            <div className="text-[11.5px] text-[#71717a]">
                              Solved in 14 min · Rating 1200
                            </div>
                          </div>
                        </div>
                        <span className="px-2 py-0.5 rounded bg-[#10b981]/12 border border-[#10b981]/25 text-[11px] text-[#34d399]">
                          Done ✓
                        </span>
                      </div>

                      <div className="px-4 py-3 flex items-center justify-between gap-3 bg-white/[0.015]">
                        <div className="flex items-center gap-2.5">
                          <Circle className="w-4 h-4 text-[#38bdf8]" />
                          <div>
                            <div className="text-[13.5px] font-medium text-[#fafafa]">
                              Earning on Bets{" "}
                              <span className="font-mono text-[11.5px] text-[#71717a]">
                                1979C
                              </span>
                            </div>
                            <div className="text-[11.5px] text-[#71717a]">
                              Includes 3 step-by-step hints &amp; timer
                            </div>
                          </div>
                        </div>
                        <Link
                          href="/coach"
                          className="px-3 py-1 rounded-full btn-white text-[11.5px] font-semibold"
                        >
                          Solve ↗
                        </Link>
                      </div>

                      <div
                        onClick={() => setHeroTagsRevealed((v) => !v)}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.025] cursor-pointer transition-colors"
                      >
                        <div className="flex items-center gap-2.5">
                          <Lock className="w-4 h-4 text-[#71717a]" />
                          <div>
                            <div className="text-[13.5px] font-medium text-[#d4d4d8]">
                              Test of Love{" "}
                              <span className="font-mono text-[11.5px] text-[#71717a]">
                                1992D
                              </span>
                            </div>
                            <div className="text-[11.5px] text-[#71717a]">
                              {heroTagsRevealed
                                ? "Rating 1400 · dp, greedy"
                                : "Click to peek at rating & tags"}
                            </div>
                          </div>
                        </div>
                        <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded bg-white/[0.04] border border-white/[0.08] text-[11px] text-[#a1a1aa]">
                          <EyeOff className="w-3 h-3" />
                          <span>{heroTagsRevealed ? "Hide" : "Hidden"}</span>
                        </span>
                      </div>
                    </div>
                  </motion.div>
                )}

                {heroTab === "contest" && (
                  <motion.div
                    key="contest"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="text-[15.5px] font-semibold">
                          Round #992 (Div. 2)
                        </div>
                        <div className="text-[12px] text-[#71717a]">
                          Rank #1,842 · +24 Rating
                        </div>
                      </div>
                      <span className="px-2.5 py-1 rounded bg-[#10b981]/12 border border-[#10b981]/25 font-mono text-[11.5px] text-[#34d399]">
                        +24
                      </span>
                    </div>

                    <div className="grid grid-cols-5 gap-2">
                      {[
                        {
                          idx: "A",
                          sub: "Solved (7m)",
                          tone: "border-[#10b981]/25 text-[#34d399]",
                        },
                        {
                          idx: "B",
                          sub: "Solved (21m)",
                          tone: "border-[#10b981]/25 text-[#34d399]",
                        },
                        {
                          idx: "C",
                          sub: "Got stuck",
                          tone: "border-[#f43f5e]/35 bg-[#f43f5e]/[0.06] text-[#fb7185]",
                        },
                        {
                          idx: "D",
                          sub: "Try next",
                          tone: "border-[#38bdf8]/35 bg-[#38bdf8]/[0.06] text-[#38bdf8]",
                        },
                        {
                          idx: "E",
                          sub: "Skipped",
                          tone: "border-white/[0.06] text-[#52525b]",
                        },
                      ].map((slot) => (
                        <div
                          key={slot.idx}
                          className={`rounded-xl border p-3 bg-[#0e0e11] ${slot.tone}`}
                        >
                          <div className="font-mono text-[13px] font-semibold">
                            {slot.idx}
                          </div>
                          <div className="text-[11px] mt-1 opacity-90">
                            {slot.sub}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="rounded-xl bg-[#0e0e11] border border-white/[0.075] p-4 text-[13px] leading-[20px] text-[#a1a1aa]">
                      <strong className="text-[#fafafa]">
                        What to study next:
                      </strong>{" "}
                      Review Bitwise Greedy (8 min read) so Problem C clicks
                      immediately, then try Problem D on your Retry List.
                    </div>
                  </motion.div>
                )}

                {heroTab === "topics" && (
                  <motion.div
                    key="topics"
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -4 }}
                    transition={{ duration: 0.16 }}
                    className="space-y-4"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[15.5px] font-semibold">
                        Strong &amp; Weak Topics
                      </span>
                      <span className="text-[12px] text-[#71717a]">
                        Goal: 1600 Expert
                      </span>
                    </div>

                    <div className="space-y-3">
                      {[
                        { tag: "Dynamic Programming", acc: 52, weak: true },
                        { tag: "Trees & DFS", acc: 48, weak: true },
                        { tag: "Graphs", acc: 61, weak: false },
                        { tag: "Greedy & Sorting", acc: 74, weak: false },
                        { tag: "Binary Search", acc: 79, weak: false },
                      ].map((t) => (
                        <div key={t.tag} className="space-y-1.5">
                          <div className="flex justify-between text-[12.5px]">
                            <span className="text-[#e4e4e7]">
                              {t.tag}{" "}
                              {t.weak && (
                                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-[#f43f5e]/12 text-[#fb7185] text-[10.5px]">
                                  Needs practice
                                </span>
                              )}
                            </span>
                            <span className="font-mono text-[#a1a1aa]">
                              {t.acc}%
                            </span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-white/[0.06] overflow-hidden">
                            <div
                              className={`h-full rounded-full ${
                                t.weak ? "bg-[#fb7185]" : "bg-[#10b981]"
                              }`}
                              style={{ width: `${t.acc}%` }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </motion.div>
      </section>

      {/* 3. SIMPLE FEATURES */}
      <section
        id="daily"
        className="max-w-[1100px] mx-auto px-6 py-20 space-y-24 border-t border-white/[0.06]"
      >
        {/* Feature 01 */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center"
        >
          <div className="lg:col-span-5 space-y-4">
            <div className="text-[12px] font-medium text-[#a1a1aa]">
              01 · Daily Practice
            </div>
            <h2 className="text-[28px] sm:text-[34px] leading-[1.12] tracking-[-0.03em] font-semibold text-[#fafafa]">
              Practice that matches your energy.
            </h2>
            <p className="text-[15px] leading-[24px] text-[#a1a1aa]">
              Tired after classes? Tap &ldquo;Take it easy&rdquo; for 2 simple
              problems to keep your habit alive. Ready to grind? Get 3
              challenges aimed at your next Codeforces rank.
            </p>
            <ul className="space-y-2 pt-1 text-[13.5px] text-[#d4d4d8]">
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#10b981]" />
                <span>Hide tags &amp; difficulty until you&apos;re ready</span>
              </li>
              <li className="flex items-center gap-2">
                <Check className="w-4 h-4 text-[#10b981]" />
                <span>Built-in solve timer &amp; 3-step non-spoiler hints</span>
              </li>
            </ul>
          </div>

          <div className="lg:col-span-7 rounded-2xl bg-[#0b0b0e] border border-white/[0.08] p-6 space-y-5">
            <div className="flex items-center justify-between text-[12px] text-[#71717a]">
              <span>Pick how you feel today</span>
              <span>Resets fresh every midnight</span>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {(Object.keys(MOOD_PRESETS) as (keyof typeof MOOD_PRESETS)[]).map(
                (key) => {
                  const item = MOOD_PRESETS[key];
                  const active = mood === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setMood(key)}
                      className={`p-3.5 rounded-xl border text-center transition-all cursor-pointer ${
                        active
                          ? "bg-white/[0.08] border-white/[0.22] text-[#fafafa]"
                          : "bg-white/[0.02] border-white/[0.06] text-[#71717a] hover:text-[#fafafa]"
                      }`}
                    >
                      <div className="text-[13.5px] font-medium">
                        {item.label}
                      </div>
                      <div className="text-[11px] text-[#71717a] mt-0.5">
                        {item.sub}
                      </div>
                    </button>
                  );
                }
              )}
            </div>

            <div className="rounded-xl bg-[#070709] border border-white/[0.06] px-4 py-3.5 flex flex-wrap items-center justify-between gap-3">
              <div>
                <div className="text-[13.5px] font-medium text-[#fafafa]">
                  {activeMood.quote}
                </div>
                <div className="text-[12px] text-[#71717a] mt-0.5">
                  {activeMood.detail}
                </div>
              </div>
              <button
                type="button"
                onClick={handleTryMood}
                className="px-4 py-1.5 rounded-lg btn-white text-[12.5px] font-semibold cursor-pointer"
              >
                Try it
              </button>
            </div>
          </div>
        </motion.div>

        {/* Feature 02 */}
        <motion.div
          id="contests"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center"
        >
          <div className="lg:col-span-7 order-2 lg:order-1 rounded-2xl bg-[#0b0b0e] border border-white/[0.08] p-6 space-y-5">
            <div className="flex items-center justify-between text-[13px]">
              <span className="font-medium text-[#fafafa]">
                Round #992 Review
              </span>
              <span className="font-mono text-[12px] text-[#a1a1aa]">
                Rank #1,842 · <span className="text-[#10b981]">+24</span>
              </span>
            </div>

            <div className="grid grid-cols-5 gap-2">
              {[
                {
                  idx: "A",
                  sub: "7 min",
                  tone: "border-white/[0.08] text-[#d4d4d8]",
                },
                {
                  idx: "B",
                  sub: "21 min",
                  tone: "border-white/[0.08] text-[#d4d4d8]",
                },
                {
                  idx: "C",
                  sub: "Got stuck",
                  tone: "border-[#f43f5e]/35 bg-[#f43f5e]/[0.06] text-[#fb7185]",
                },
                {
                  idx: "D",
                  sub: "Try next",
                  tone: "border-[#38bdf8]/35 bg-[#38bdf8]/[0.06] text-[#38bdf8]",
                },
                {
                  idx: "E",
                  sub: "Skipped",
                  tone: "border-white/[0.05] text-[#52525b]",
                },
              ].map((cell) => (
                <div
                  key={cell.idx}
                  className={`rounded-lg border p-2.5 ${cell.tone}`}
                >
                  <div className="font-mono text-[12.5px] font-semibold">
                    {cell.idx}
                  </div>
                  <div className="text-[11px] opacity-85 mt-0.5">{cell.sub}</div>
                </div>
              ))}
            </div>

            <div className="rounded-xl bg-[#070709] border border-white/[0.06] p-4 space-y-1">
              <div className="text-[11.5px] font-medium text-[#71717a]">
                What to learn next
              </div>
              <p className="text-[13px] leading-[20px] text-[#d4d4d8]">
                Problem C uses <strong className="text-white">Bitwise Greedy</strong>.
                Problem D uses <strong className="text-white">Tree DP</strong> —
                both are saved to your Retry List automatically.
              </p>
            </div>
          </div>

          <div className="lg:col-span-5 order-1 lg:order-2 space-y-4">
            <div className="text-[12px] font-medium text-[#a1a1aa]">
              02 · After Every Contest
            </div>
            <h2 className="text-[28px] sm:text-[34px] leading-[1.12] tracking-[-0.03em] font-semibold text-[#fafafa]">
              See what went wrong and what to learn next.
            </h2>
            <p className="text-[15px] leading-[24px] text-[#a1a1aa]">
              Right after a Codeforces round ends, Monodot checks your submissions,
              shows which problems to retry, and points you to the exact topic to
              study so you crush it next time.
            </p>
          </div>
        </motion.div>

        {/* Feature 03 */}
        <motion.div
          id="guides"
          initial={{ opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.4 }}
          className="space-y-8"
        >
          <div className="max-w-2xl space-y-3">
            <div className="inline-flex items-center gap-2 text-[12px] font-medium text-[#a1a1aa]">
              <BookOpen className="w-3.5 h-3.5" />
              <span>03 · Trusted Study Links</span>
            </div>
            <h2 className="text-[28px] sm:text-[34px] leading-[1.12] tracking-[-0.03em] font-semibold text-[#fafafa]">
              Short guides and videos right when you need them.
            </h2>
            <p className="text-[15px] leading-[24px] text-[#a1a1aa]">
              No endless searching. Every weak topic links directly to
              CP-Algorithms, USACO Guide, and clear YouTube explanations.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {STUDY_CARDS.map((card) => (
              <div
                key={card.title}
                className="rounded-xl bg-[#0b0b0e] border border-white/[0.075] hover:border-white/[0.18] p-5 flex flex-col justify-between gap-5 transition-colors"
              >
                <div>
                  <h3 className="text-[15px] font-semibold text-[#fafafa]">
                    {card.title}
                  </h3>
                  <div className="font-mono text-[11.5px] text-[#71717a] mt-1">
                    Rating {card.rating}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  {card.links.map((lk) => {
                    const external = lk.href.startsWith("http");
                    return external ? (
                      <a
                        key={lk.label}
                        href={lk.href}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] hover:border-white/25 text-[11.5px] text-[#a1a1aa] hover:text-white transition-colors"
                      >
                        {lk.label} ↗
                      </a>
                    ) : (
                      <Link
                        key={lk.label}
                        href={lk.href}
                        className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] hover:border-white/25 text-[11.5px] text-[#a1a1aa] hover:text-white transition-colors"
                      >
                        {lk.label}
                      </Link>
                    );
                  })}
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      </section>

      {/* 4. FREE FOREVER CALLOUT */}
      <section id="free" className="max-w-[780px] mx-auto px-6 pb-24">
        <div className="rounded-2xl bg-[#0b0b0e] border border-white/[0.085] px-8 py-12 text-center space-y-4">
          <div className="text-[12px] font-medium text-[#71717a]">
            Always Free
          </div>
          <h2 className="text-[28px] sm:text-[34px] font-semibold tracking-[-0.03em] text-[#fafafa]">
            Free for every Codeforces learner
          </h2>
          <p className="text-[14px] text-[#a1a1aa]">
            $0/month · Unlimited practice plans · Live Codeforces sync ·
            Contest review
          </p>
          <div className="pt-3">
            <Link
              href="/login"
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl btn-white text-[13.5px] font-semibold"
            >
              <span>Start Practicing Free</span>
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* 5. SIMPLE FOOTER */}
      <footer className="border-t border-white/[0.06] bg-[#050507]">
        <div className="max-w-[1100px] mx-auto px-6 py-12 grid grid-cols-2 md:grid-cols-4 gap-10 text-[13px]">
          <div className="col-span-2 md:col-span-1 space-y-3">
            <div className="flex items-center gap-2">
              <MonodotMark className="w-6 h-6" />
              <span className="text-[14.5px] font-semibold text-[#fafafa]">
                Monodot
              </span>
            </div>
            <p className="text-[#71717a] leading-relaxed">
              Your simple daily practice partner for Codeforces.
            </p>
            <div className="text-[11.5px] text-[#52525b]">© 2026 Monodot</div>
          </div>

          <div className="space-y-2.5">
            <div className="font-semibold text-[#fafafa]">App</div>
            <div className="flex flex-col gap-2 text-[#71717a]">
              <Link href="/coach" className="hover:text-[#fafafa]">
                Today
              </Link>
              <Link href="/analysis" className="hover:text-[#fafafa]">
                My Progress
              </Link>
              <Link href="/upsolve" className="hover:text-[#fafafa]">
                Bookmarks
              </Link>
              <Link href="/settings" className="hover:text-[#fafafa]">
                Settings
              </Link>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="font-semibold text-[#fafafa]">Study Links</div>
            <div className="flex flex-col gap-2 text-[#71717a]">
              <a
                href="https://cp-algorithms.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#fafafa]"
              >
                CP-Algorithms
              </a>
              <a
                href="https://usaco.guide/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#fafafa]"
              >
                USACO Guide
              </a>
              <a
                href="https://codeforces.com/"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#fafafa]"
              >
                Codeforces
              </a>
            </div>
          </div>

          <div className="space-y-2.5">
            <div className="font-semibold text-[#fafafa]">Support</div>
            <div className="flex flex-col gap-2 text-[#71717a] items-start">
              <button
                type="button"
                onClick={() => triggerHelpModal("faq")}
                className="hover:text-[#fafafa] cursor-pointer"
              >
                Help &amp; FAQ
              </button>
              <button
                type="button"
                onClick={() => triggerHelpModal("issue")}
                className="hover:text-[#fafafa] cursor-pointer"
              >
                Report an Issue
              </button>
              <button
                type="button"
                onClick={() => triggerCoffeeModal()}
                className="hover:text-[#fbbf24] cursor-pointer transition-colors"
              >
                Buy Me a Coffee
              </button>
              <a
                href="mailto:usemonodot.dev@gmail.com"
                className="hover:text-[#fafafa]"
              >
                Contact Us
              </a>
              <div className="inline-flex items-center gap-1.5 text-[11.5px] text-[#a1a1aa] pt-1">
                <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                <span>Codeforces API: Online</span>
              </div>
            </div>
          </div>
        </div>
      </footer>
      </div>
    </div>
  );
}
