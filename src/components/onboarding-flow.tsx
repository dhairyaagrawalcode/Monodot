"use client";

import React, { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Minus, Plus } from "lucide-react";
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

export function OnboardingFlow() {
  const pathname = usePathname();
  const {
    hydrated,
    profile,
    settings,
    onboardingStage,
    saveOnboardingProfile,
  } = useMonodot();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  // Form state (always starts empty for a fresh user)
  const [fullName, setFullName] = useState("");
  const [age, setAge] = useState("");
  const [email, setEmail] = useState("");
  const [background, setBackground] =
    useState<NonNullable<CFProfile["background"]>>("College Student");
  const [college, setCollege] = useState("");
  const [targetRating, setTargetRating] = useState(settings.targetRating);
  const [targetRankLabel, setTargetRankLabel] = useState(
    settings.targetRankLabel
  );
  const [dailyGoal, setDailyGoal] = useState(settings.dailyProblemGoal);
  const [language, setLanguage] = useState<PreferredLanguage>(
    settings.preferredLanguage
  );

  // Show on all workspace pages so first-time users cannot bypass the setup form
  const isWorkspaceRoute =
    pathname.startsWith("/coach") ||
    pathname.startsWith("/roadmap") ||
    pathname.startsWith("/analysis") ||
    pathname.startsWith("/solved") ||
    pathname.startsWith("/solve") ||
    pathname.startsWith("/upsolve") ||
    pathname.startsWith("/settings");

  useEffect(() => {
    if (onboardingStage === "form") {
      setFullName("");
      setAge("");
      setEmail("");
      setCollege("");
      setTargetRating(settings.targetRating);
      setTargetRankLabel(settings.targetRankLabel);
      setDailyGoal(settings.dailyProblemGoal);
      setLanguage(settings.preferredLanguage);
    }
  }, [
    onboardingStage,
    settings.dailyProblemGoal,
    settings.preferredLanguage,
    settings.targetRankLabel,
    settings.targetRating,
  ]);

  if (!mounted || !hydrated || !isWorkspaceRoute || onboardingStage === "none") {
    return null;
  }

  const handleSubmitForm = (e: React.FormEvent) => {
    e.preventDefault();
    if (!fullName.trim()) return;
    const parsedAge = Number(age);
    saveOnboardingProfile({
      fullName: fullName.trim(),
      age: Number.isFinite(parsedAge) && parsedAge > 0 ? parsedAge : undefined,
      email: email.trim(),
      background,
      college: college.trim() || undefined,
      targetRating,
      targetRankLabel,
      dailyProblemGoal: dailyGoal,
      preferredLanguage: language,
    });
  };

  return (
    <AnimatePresence>
      {/* NEW USER WELCOME PROFILE FORM */}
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
                    Welcome to Monodot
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

            {/* College / Campus (optional) */}
            {background === "College Student" && (
              <div className="space-y-1.5">
                <label className="text-[12px] font-medium text-[#a1a1aa]">
                  College / Campus{" "}
                  <span className="text-[#52525b] font-normal">(optional)</span>
                </label>
                <input
                  type="text"
                  value={college}
                  onChange={(e) => setCollege(e.target.value)}
                  placeholder="e.g. NST Sonipat, NST Pune, IIT Delhi"
                  className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-white/30 px-3.5 py-2.5 text-[13.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                />
              </div>
            )}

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

            {/* Footer CTA (Required for first-time signup — no skip) */}
            <div className="flex items-center justify-between gap-3 pt-3 border-t border-white/[0.07]">
              <span className="text-[11.5px] text-[#71717a]">
                Complete your profile to enter Monodot
              </span>
              <button
                type="submit"
                disabled={!fullName.trim() || !email.trim()}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl btn-white text-[13px] font-semibold cursor-pointer disabled:opacity-40"
              >
                <span>Start Practicing</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          </motion.form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
