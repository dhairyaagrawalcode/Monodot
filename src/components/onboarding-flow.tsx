"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  BarChart3,
  Bookmark,
  Check,
  Flame,
  HelpCircle,
  Minus,
  Plus,
  Sparkles,
} from "lucide-react";
import { MonodotMark } from "@/components/app-shell";
import { useMonodot } from "@/context/monodot-context";
import { CFProfile, PreferredLanguage } from "@/types/monodot";

const TARGET_RANKS = [
  { label: "Pupil", rating: 1200 },
  { label: "Specialist", rating: 1400 },
  { label: "Expert", rating: 1600 },
  { label: "CM", rating: 1900 },
];

const BACKGROUNDS: NonNullable<CFProfile["background"]>[] = [
  "School Student",
  "College Student",
  "Working / Self-Taught",
];

interface TourStep {
  target: string;
  title: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const TOUR_STEPS: TourStep[] = [
  {
    target: "nav-today",
    title: "Today — Your Daily Coach",
    description:
      "Tell Monodot how you feel or tap a quick prompt. It picks fresh Codeforces problems for your level and resets cleanly every midnight.",
    icon: Sparkles,
  },
  {
    target: "nav-progress",
    title: "My Progress — Full Analytics",
    description:
      "Track your rating curve, 12-month submission heatmap, strong & weak topics, contest breakdowns, and solve speed.",
    icon: BarChart3,
  },
  {
    target: "nav-bookmarks",
    title: "Bookmarks — Save Problems",
    description:
      "Bookmark any problem from Today or My Progress in 1 click, or paste any Codeforces link/ID with your own personal notes.",
    icon: Bookmark,
  },
  {
    target: "habit-strip",
    title: "Today's Goal & Streak",
    description:
      "Quietly tracks your real Codeforces streak and daily problem progress in the corner as you stay consistent.",
    icon: Flame,
  },
  {
    target: "help-btn",
    title: "Help & Issue Reporting",
    description:
      "Spot a bug or have an idea? Open Help & Issues anytime — or press ⌘K anywhere for instant search.",
    icon: HelpCircle,
  },
];

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

export function OnboardingFlow() {
  const pathname = usePathname();
  const {
    profile,
    settings,
    onboardingStage,
    saveOnboardingProfile,
    finishOnboardingTour,
    setSidebarCollapsed,
  } = useMonodot();

  // Form state (always starts empty for a fresh user)
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [email, setEmail] = useState("");
  const [background, setBackground] =
    useState<NonNullable<CFProfile["background"]>>("College Student");
  const [targetRating, setTargetRating] = useState(settings.targetRating);
  const [targetRankLabel, setTargetRankLabel] = useState(
    settings.targetRankLabel
  );
  const [dailyGoal, setDailyGoal] = useState(settings.dailyProblemGoal);
  const [language, setLanguage] = useState<PreferredLanguage>(
    settings.preferredLanguage
  );

  // Tour state
  const [tourIdx, setTourIdx] = useState(0);
  const [spotlightRect, setSpotlightRect] = useState<RectBox | null>(null);

  // Only show on main workspace pages
  const isWorkspaceRoute =
    pathname.startsWith("/coach") ||
    pathname.startsWith("/analysis") ||
    pathname.startsWith("/upsolve") ||
    pathname.startsWith("/settings");

  useEffect(() => {
    if (onboardingStage === "form") {
      setFullName("");
      setAge("");
      setEmail("");
      setTargetRating(settings.targetRating);
      setTargetRankLabel(settings.targetRankLabel);
      setDailyGoal(settings.dailyProblemGoal);
      setLanguage(settings.preferredLanguage);
    }
    if (onboardingStage === "tour") {
      setTourIdx(0);
      // Ensure sidebar is expanded during the tour so all highlighted elements are crystal clear
      setSidebarCollapsed(false);
    }
  }, [
    onboardingStage,
    setSidebarCollapsed,
    settings.dailyProblemGoal,
    settings.preferredLanguage,
    settings.targetRankLabel,
    settings.targetRating,
  ]);

  // Measure target element bounding rect for spotlight highlight
  useEffect(() => {
    if (onboardingStage !== "tour" || !isWorkspaceRoute) {
      setSpotlightRect(null);
      return;
    }

    const measure = () => {
      const step = TOUR_STEPS[tourIdx];
      if (!step) return;
      const el = document.querySelector(`[data-tour="${step.target}"]`);
      if (!el) {
        setSpotlightRect(null);
        return;
      }
      const r = el.getBoundingClientRect();
      setSpotlightRect({
        top: r.top - 4,
        left: r.left - 4,
        width: r.width + 8,
        height: r.height + 8,
      });
    };

    const raf = window.requestAnimationFrame(measure);
    const timer = window.setTimeout(measure, 300);
    window.addEventListener("resize", measure);
    return () => {
      window.cancelAnimationFrame(raf);
      window.clearTimeout(timer);
      window.removeEventListener("resize", measure);
    };
  }, [onboardingStage, tourIdx, isWorkspaceRoute]);

  if (!isWorkspaceRoute || onboardingStage === "none") return null;

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const parsedAge = Number(age);
    saveOnboardingProfile({
      fullName: fullName.trim(),
      age: Number.isFinite(parsedAge) && parsedAge > 0 ? parsedAge : undefined,
      email: email.trim(),
      background,
      targetRating,
      targetRankLabel,
      dailyProblemGoal: dailyGoal,
      preferredLanguage: language,
    });
  };

  const activeStep = TOUR_STEPS[tourIdx];
  const StepIcon = activeStep?.icon ?? Sparkles;

  // Position tour card cleanly to the right of the sidebar spotlight
  const cardTop = spotlightRect
    ? Math.max(
        24,
        Math.min(
          typeof window !== "undefined" ? window.innerHeight - 250 : 400,
          spotlightRect.top - 12
        )
      )
    : 180;
  const cardLeft = spotlightRect ? spotlightRect.left + spotlightRect.width + 20 : 280;

  return (
    <AnimatePresence>
      {/* ============================================================
          STAGE 1: NEW USER WELCOME PROFILE FORM
      ============================================================ */}
      {onboardingStage === "form" && (
        <motion.div
          key="onboarding-form"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] bg-black/80 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
        >
          <motion.form
            onSubmit={handleSubmitForm}
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.97, y: 8 }}
            transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            className="w-full max-w-[560px] rounded-2xl bg-[#0e0e12] border border-white/[0.11] p-6 sm:p-7 space-y-5 shadow-[0_40px_120px_rgba(0,0,0,0.92)]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <MonodotMark className="w-9 h-9" />
                <div>
                  <div className="font-mono text-[10.5px] uppercase tracking-wider text-[#38bdf8]">
                    Step 1 of 2 · Welcome to Monodot
                  </div>
                  <h2 className="text-[19px] font-semibold tracking-[-0.02em] text-[#fafafa]">
                    Quick profile setup for{" "}
                    <span className="font-mono text-[#d4d4d8]">
                      {profile.handle}
                    </span>
                  </h2>
                </div>
              </div>
            </div>

            {/* Name + Age */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
              <div className="sm:col-span-8 space-y-1.5">
                <label className="text-[12px] font-medium text-[#a1a1aa]">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="e.g. Alex Chen"
                  className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-white/30 px-3.5 py-2.5 text-[13.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                />
              </div>

              <div className="sm:col-span-4 space-y-1.5">
                <label className="text-[12px] font-medium text-[#a1a1aa]">
                  Age
                </label>
                <input
                  type="number"
                  min={10}
                  max={80}
                  value={age}
                  onChange={(e) => setAge(e.target.value)}
                  placeholder="e.g. 19"
                  className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-white/30 px-3.5 py-2.5 text-[13.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                />
              </div>
            </div>

            {/* Email */}
            <div className="space-y-1.5">
              <label className="text-[12px] font-medium text-[#a1a1aa]">
                Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@gmail.com"
                className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-white/30 px-3.5 py-2.5 text-[13.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
              />
            </div>

            {/* Background */}
            <div className="space-y-2">
              <label className="text-[12px] font-medium text-[#a1a1aa]">
                What best describes you?
              </label>
              <div className="grid grid-cols-3 gap-2">
                {BACKGROUNDS.map((bg) => (
                  <button
                    key={bg}
                    type="button"
                    onClick={() => setBackground(bg)}
                    className={`py-2 px-2.5 rounded-xl border text-[12px] font-medium transition-colors cursor-pointer ${
                      background === bg
                        ? "bg-white/[0.1] border-white/[0.24] text-[#fafafa]"
                        : "bg-[#09090b] border-white/[0.08] text-[#a1a1aa] hover:text-[#fafafa]"
                    }`}
                  >
                    {bg}
                  </button>
                ))}
              </div>
            </div>

            {/* Target Rating */}
            <div className="space-y-2">
              <label className="text-[12px] font-medium text-[#a1a1aa]">
                Your next Codeforces goal
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-1.5 p-1 rounded-xl bg-[#09090b] border border-white/[0.08]">
                {TARGET_RANKS.map((rk) => {
                  const active = targetRating === rk.rating;
                  return (
                    <button
                      key={rk.rating}
                      type="button"
                      onClick={() => {
                        setTargetRating(rk.rating);
                        setTargetRankLabel(
                          rk.label === "CM" ? "Candidate Master" : rk.label
                        );
                      }}
                      className={`py-1.5 px-2 rounded-lg font-mono text-[11.5px] transition-colors cursor-pointer ${
                        active
                          ? "bg-[#fafafa] text-[#09090b] font-semibold"
                          : "text-[#a1a1aa] hover:text-[#fafafa]"
                      }`}
                    >
                      {rk.label} {rk.rating}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Daily Goal + Coding Language */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[#a1a1aa]">
                  Daily Problem Goal
                </label>
                <div className="flex items-center justify-between p-1 rounded-xl bg-[#09090b] border border-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setDailyGoal((g) => Math.max(1, g - 1))}
                    className="w-7 h-7 rounded-lg hover:bg-white/[0.08] text-[#a1a1aa] flex items-center justify-center cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" />
                  </button>
                  <span className="font-mono text-[12.5px] text-[#fafafa] tabular-nums">
                    {dailyGoal} / day
                  </span>
                  <button
                    type="button"
                    onClick={() => setDailyGoal((g) => Math.min(8, g + 1))}
                    className="w-7 h-7 rounded-lg hover:bg-white/[0.08] text-[#a1a1aa] flex items-center justify-center cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[#a1a1aa]">
                  Preferred Language
                </label>
                <select
                  value={language}
                  onChange={(e) =>
                    setLanguage(e.target.value as PreferredLanguage)
                  }
                  className="w-full rounded-xl bg-[#09090b] border border-white/[0.08] px-3 py-2 font-mono text-[12.5px] text-[#fafafa] focus:outline-none"
                >
                  <option value="C++20">C++20</option>
                  <option value="Python 3">Python 3</option>
                  <option value="Java">Java</option>
                  <option value="Rust">Rust</option>
                </select>
              </div>
            </div>

            {/* Footer CTA */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.07]">
              <button
                type="button"
                onClick={finishOnboardingTour}
                className="text-[12.5px] text-[#71717a] hover:text-[#fafafa] cursor-pointer"
              >
                Skip setup
              </button>
              <button
                type="submit"
                disabled={!fullName.trim() || !email.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-white text-[13px] font-semibold cursor-pointer disabled:opacity-40"
              >
                <span>Continue to Quick Tour</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}

      {/* ============================================================
          STAGE 2: INTERACTIVE 5-STEP SPOTLIGHT WEBSITE TOUR
      ============================================================ */}
      {onboardingStage === "tour" && activeStep && (
        <motion.div
          key="onboarding-tour"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[120] pointer-events-auto"
        >
          {/* Fallback backdrop only when no target element rect is found */}
          {!spotlightRect && <div className="absolute inset-0 bg-black/75" />}

          {/* True Cutout Spotlight: dims everything OUTSIDE, keeps target 100% bright INSIDE */}
          {spotlightRect && (
            <motion.div
              layout
              transition={{ type: "spring", stiffness: 360, damping: 32 }}
              style={{
                top: spotlightRect.top,
                left: spotlightRect.left,
                width: spotlightRect.width,
                height: spotlightRect.height,
              }}
              className="fixed z-[121] rounded-2xl border-2 border-[#fafafa] bg-white/[0.03] shadow-[0_0_0_9999px_rgba(0,0,0,0.78),0_0_28px_rgba(255,255,255,0.24)] pointer-events-none"
            />
          )}

          {/* Floating Tour Callout Card */}
          <motion.div
            key={tourIdx}
            initial={{ opacity: 0, x: -8 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.2 }}
            style={{
              top: cardTop,
              left: Math.min(
                cardLeft,
                typeof window !== "undefined" ? window.innerWidth - 360 : 280
              ),
            }}
            className="fixed z-[122] w-[340px] max-w-[calc(100vw-32px)] rounded-2xl bg-[#101014] border border-white/[0.16] p-5 space-y-4 shadow-[0_30px_90px_rgba(0,0,0,0.92)]"
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-[#38bdf8]">
                <StepIcon className="w-3.5 h-3.5" />
                <span>
                  Tour · Step {tourIdx + 1} of {TOUR_STEPS.length}
                </span>
              </span>
              <button
                type="button"
                onClick={finishOnboardingTour}
                className="text-[11.5px] text-[#71717a] hover:text-[#fafafa] cursor-pointer"
              >
                Skip tour
              </button>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-[16px] font-semibold text-[#fafafa]">
                {activeStep.title}
              </h3>
              <p className="text-[13px] leading-[20px] text-[#a1a1aa]">
                {activeStep.description}
              </p>
            </div>

            {/* Step Progress Dots */}
            <div className="flex items-center gap-1.5">
              {TOUR_STEPS.map((_, i) => (
                <span
                  key={i}
                  className={`h-1.5 rounded-full transition-all ${
                    i === tourIdx
                      ? "w-5 bg-[#fafafa]"
                      : i < tourIdx
                        ? "w-1.5 bg-[#34d399]"
                        : "w-1.5 bg-white/15"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <button
                type="button"
                disabled={tourIdx === 0}
                onClick={() => setTourIdx((i) => Math.max(0, i - 1))}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg btn-subtle text-[12px] font-medium cursor-pointer disabled:opacity-30"
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Back</span>
              </button>

              {tourIdx < TOUR_STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setTourIdx((i) => i + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg btn-white text-[12.5px] font-semibold cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={finishOnboardingTour}
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg btn-white text-[12.5px] font-semibold cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  <span>Start Practicing</span>
                </button>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
