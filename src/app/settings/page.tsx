"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Clock,
  Code2,
  LogOut,
  Mail,
  Minus,
  Plus,
  RefreshCw,
  Sliders,
  Target,
  Trash2,
  User,
} from "lucide-react";
import { AppShell } from "@/components/app-shell";
import { useMonodot } from "@/context/monodot-context";
import { LearningFormat, PreferredLanguage } from "@/types/monodot";

type SettingsSection = "account" | "goal" | "practice" | "reset";

const TARGET_RANKS = [
  { label: "Pupil", rating: 1200 },
  { label: "Specialist", rating: 1400 },
  { label: "Expert", rating: 1600 },
  { label: "CM", rating: 1900 },
];

const TIMEZONES = [
  {
    value: "Asia/Kolkata",
    label: "India (IST) — Resets at 12:00 AM",
  },
  { value: "UTC", label: "UTC — Resets at 12:00 AM" },
  {
    value: "America/New_York",
    label: "US Eastern — Resets at 12:00 AM",
  },
  {
    value: "Europe/London",
    label: "UK / London — Resets at 12:00 AM",
  },
];

const SECTIONS: {
  id: SettingsSection;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}[] = [
  { id: "account", label: "Your Account", icon: User },
  { id: "goal", label: "Your Goal", icon: Target },
  { id: "practice", label: "Practice Style", icon: Sliders },
  { id: "reset", label: "Daily Reset", icon: Clock },
];

export default function SettingsPage() {
  const router = useRouter();
  const {
    profile,
    settings,
    updateSettings,
    isSyncing,
    syncError,
    syncCodeforcesNow,
    timeRemainingLabel,
    clearTodaysDesk,
    signOutDevice,
    saveOnboardingProfile,
  } = useMonodot();

  const [activeSection, setActiveSection] = useState<SettingsSection>("account");
  const [saved, setSaved] = useState(false);
  const [cleared, setCleared] = useState(false);
  const [fullNameInput, setFullNameInput] = useState("");
  const [emailInput, setEmailInput] = useState("");
  const [collegeInput, setCollegeInput] = useState("");

  useEffect(() => {
    setFullNameInput(profile.fullName ?? "");
    setEmailInput(profile.googleEmail ?? "");
    setCollegeInput(profile.college ?? "");
  }, [profile.fullName, profile.googleEmail, profile.college]);

  const handleSave = () => {
    if (fullNameInput.trim() || emailInput.trim() || collegeInput.trim()) {
      saveOnboardingProfile({
        fullName: fullNameInput.trim() || profile.fullName || profile.handle,
        age: profile.age,
        email: emailInput.trim() || profile.googleEmail,
        background: profile.background || "College Student",
        college: collegeInput.trim() || undefined,
        targetRating: settings.targetRating,
        targetRankLabel: settings.targetRankLabel,
        dailyProblemGoal: settings.dailyProblemGoal,
        preferredLanguage: settings.preferredLanguage,
      });
    }
    setSaved(true);
    setTimeout(() => setSaved(false), 2000);
  };

  const handleClearToday = () => {
    clearTodaysDesk();
    setCleared(true);
    setTimeout(() => setCleared(false), 2000);
  };

  return (
    <AppShell
      topBarLeft={
        <div className="flex items-center gap-2.5 min-w-0">
          <h1 className="text-[14.5px] font-semibold text-[#fafafa] tracking-[-0.015em]">
            Settings
          </h1>
          <span className="text-white/15">·</span>
          <span className="hidden sm:inline text-[12px] text-[#71717a] truncate">
            {SECTIONS.find((s) => s.id === activeSection)?.label}
          </span>
        </div>
      }
      topBarRight={
        <button
          type="button"
          onClick={handleSave}
          className="px-4 py-1.5 rounded-full btn-white text-[12px] font-semibold cursor-pointer"
        >
          {saved ? "Saved ✓" : "Save Changes"}
        </button>
      }
    >
      <div className="flex-1 overflow-y-auto px-6 sm:px-10 py-8">
        <div className="max-w-[920px] mx-auto grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10">
          {/* Section Switcher (Sidebar on desktop, pills on mobile) */}
          <aside className="md:col-span-3">
            <nav
              aria-label="Settings sections"
              className="flex md:flex-col flex-wrap gap-1"
            >
              {SECTIONS.map((sec) => {
                const Icon = sec.icon;
                const active = activeSection === sec.id;
                return (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => setActiveSection(sec.id)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-2.5 px-3 py-2 rounded-lg text-[13px] font-medium transition-colors cursor-pointer text-left ${
                      active
                        ? "bg-white/[0.08] border border-white/[0.11] text-[#fafafa]"
                        : "text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.03] border border-transparent"
                    }`}
                  >
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? "text-[#fafafa]" : "text-[#71717a]"
                      }`}
                    />
                    <span>{sec.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Active Section Content (1 Clean View at a Time — No Long Scroll) */}
          <div className="md:col-span-9">
            {/* SECTION 1: YOUR ACCOUNT */}
            {activeSection === "account" && (
              <section className="space-y-5">
                <div>
                  <h2 className="text-[17px] font-semibold text-[#fafafa]">
                    Your Account
                  </h2>
                  <p className="text-[13px] text-[#71717a] mt-0.5">
                    Your signed-in Google email and connected Codeforces profile.
                  </p>
                </div>

                <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                  {/* Editable Profile Details */}
                  <div className="py-5 space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <label className="text-[12px] font-medium text-[#a1a1aa]">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          placeholder="Your name"
                          className="w-full rounded-xl bg-[#0e0e12] border border-white/[0.09] focus:border-white/30 px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[12px] font-medium text-[#a1a1aa]">
                          Email Address
                        </label>
                        <input
                          type="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="you@email.com"
                          className="w-full rounded-xl bg-[#0e0e12] border border-white/[0.09] focus:border-white/30 px-3.5 py-2 font-mono text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-medium text-[#a1a1aa]">
                        College / Campus{" "}
                        <span className="text-[#52525b] font-normal">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={collegeInput}
                        onChange={(e) => setCollegeInput(e.target.value)}
                        placeholder="e.g. NST Blr, IIT Delhi"
                        className="w-full rounded-xl bg-[#0e0e12] border border-white/[0.09] focus:border-white/30 px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="py-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#a1a1aa]">
                        <Mail className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="text-[13.5px] font-medium text-[#fafafa]">
                          Email Account
                        </div>
                        <div className="font-mono text-[12px] text-[#71717a]">
                          {profile.googleEmail || "Not set"}
                        </div>
                      </div>
                    </div>
                    {profile.googleEmail ? (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-[11.5px] text-[#d4d4d8]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
                        Connected
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-[11.5px] text-[#a1a1aa]">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b]" />
                        Incomplete
                      </span>
                    )}
                  </div>

                  <div className="py-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <div className="w-9 h-9 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-[#a1a1aa]">
                        <Code2 className="w-4 h-4" />
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-[13.5px] font-medium text-[#fafafa]">
                            {profile.handle}
                          </span>
                          <span className="px-2 py-0.5 rounded bg-[#10b981]/12 border border-[#10b981]/25 text-[11px] text-[#34d399]">
                            Verified ✓
                          </span>
                        </div>
                        <div className="text-[12px] text-[#71717a] mt-0.5 tabular-nums">
                          Rating {profile.rating} ({profile.rank}) · Best{" "}
                          {profile.maxRating}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={syncCodeforcesNow}
                        disabled={isSyncing}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg btn-subtle text-[12px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw
                          className={`w-3.5 h-3.5 ${
                            isSyncing ? "animate-spin" : ""
                          }`}
                        />
                        <span>{isSyncing ? "Refreshing..." : "Refresh Now"}</span>
                      </button>
                      <Link
                        href="/login"
                        className="px-3 py-1.5 rounded-lg btn-subtle text-[12px] font-medium"
                      >
                        Switch Handle
                      </Link>
                    </div>
                  </div>

                  <div className="py-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[13.5px] font-medium text-[#fafafa]">
                        Sign out on this device
                      </div>
                      <div className="text-[12.5px] text-[#71717a]">
                        Disconnect your session on this browser and return to the
                        home page.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        signOutDevice();
                        router.push("/");
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#f43f5e]/10 hover:bg-[#f43f5e]/20 border border-[#f43f5e]/25 text-[12px] font-medium text-[#fb7185] transition-colors cursor-pointer"
                    >
                      <LogOut className="w-3.5 h-3.5" />
                      <span>Sign Out</span>
                    </button>
                  </div>
                </div>

                {syncError && (
                  <div className="rounded-lg bg-[#f43f5e]/10 border border-[#f43f5e]/30 px-3.5 py-2 text-[12px] text-[#fb7185]">
                    {syncError}
                  </div>
                )}
              </section>
            )}

            {/* SECTION 2: YOUR GOAL */}
            {activeSection === "goal" && (
              <section className="space-y-5">
                <div>
                  <h2 className="text-[17px] font-semibold text-[#fafafa]">
                    Your Goal
                  </h2>
                  <p className="text-[13px] text-[#71717a] mt-0.5">
                    Monodot uses this to pick problems that are just the right
                    difficulty for you.
                  </p>
                </div>

                <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                  <div className="py-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[13.5px] font-medium text-[#fafafa]">
                        Target Rating
                      </span>
                      <span className="text-[12px] text-[#71717a]">
                        Sets your challenge level
                      </span>
                    </div>

                    <div className="grid grid-cols-2 sm:grid-cols-4 p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08] gap-1">
                      {TARGET_RANKS.map((rk) => {
                        const active = settings.targetRating === rk.rating;
                        return (
                          <button
                            key={rk.rating}
                            type="button"
                            onClick={() =>
                              updateSettings({
                                targetRating: rk.rating,
                                targetRankLabel:
                                  rk.label === "CM"
                                    ? "Candidate Master"
                                    : rk.label,
                              })
                            }
                            className={`py-2 px-3 rounded-lg font-mono text-[12px] transition-colors cursor-pointer ${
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

                  <div className="py-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[13.5px] font-medium text-[#fafafa]">
                        Daily Goal
                      </div>
                      <div className="text-[12.5px] text-[#71717a]">
                        How many problems you aim to solve each day
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-3 p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08]">
                      <button
                        type="button"
                        aria-label="Decrease daily goal"
                        onClick={() =>
                          updateSettings({
                            dailyProblemGoal: Math.max(
                              1,
                              settings.dailyProblemGoal - 1
                            ),
                          })
                        }
                        className="w-7 h-7 rounded-lg hover:bg-white/[0.08] text-[#a1a1aa] flex items-center justify-center cursor-pointer"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="font-mono text-[12.5px] text-[#fafafa] min-w-[125px] text-center tabular-nums">
                        {settings.dailyProblemGoal} problem
                        {settings.dailyProblemGoal > 1 ? "s" : ""} / day
                      </span>
                      <button
                        type="button"
                        aria-label="Increase daily goal"
                        onClick={() =>
                          updateSettings({
                            dailyProblemGoal: Math.min(
                              8,
                              settings.dailyProblemGoal + 1
                            ),
                          })
                        }
                        className="w-7 h-7 rounded-lg hover:bg-white/[0.08] text-[#a1a1aa] flex items-center justify-center cursor-pointer"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="py-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[13.5px] font-medium text-[#fafafa]">
                        Coding Language
                      </div>
                      <div className="text-[12.5px] text-[#71717a]">
                        Used when Monodot explains ideas or time limits
                      </div>
                    </div>

                    <div className="inline-flex p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08] gap-1">
                      {(
                        [
                          "C++20",
                          "Python 3",
                          "Java",
                          "Rust",
                        ] as PreferredLanguage[]
                      ).map((lang) => {
                        const active = settings.preferredLanguage === lang;
                        return (
                          <button
                            key={lang}
                            type="button"
                            onClick={() =>
                              updateSettings({ preferredLanguage: lang })
                            }
                            className={`px-3 py-1 rounded-lg font-mono text-[12px] transition-colors cursor-pointer ${
                              active
                                ? "bg-[#fafafa] text-[#09090b] font-semibold"
                                : "text-[#a1a1aa] hover:text-[#fafafa]"
                            }`}
                          >
                            {lang}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* SECTION 3: PRACTICE STYLE */}
            {activeSection === "practice" && (
              <section className="space-y-5">
                <div>
                  <h2 className="text-[17px] font-semibold text-[#fafafa]">
                    Practice Style
                  </h2>
                  <p className="text-[13px] text-[#71717a] mt-0.5">
                    Choose whether to hide tags and how you prefer to learn new
                    topics.
                  </p>
                </div>

                <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                  <div className="py-5 flex items-center justify-between gap-6">
                    <div>
                      <div className="text-[13.5px] font-medium text-[#fafafa]">
                        Hide difficulty &amp; topic tags
                      </div>
                      <div className="text-[12.5px] text-[#71717a]">
                        Keep problem ratings and tags hidden until you click to
                        reveal them — just like a real contest.
                      </div>
                    </div>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={settings.spoilerShield}
                      onClick={() =>
                        updateSettings({
                          spoilerShield: !settings.spoilerShield,
                        })
                      }
                      className={`w-11 h-6 rounded-full p-0.5 transition-colors flex items-center shrink-0 cursor-pointer ${
                        settings.spoilerShield
                          ? "bg-[#fafafa] justify-end"
                          : "bg-white/[0.14] justify-start"
                      }`}
                    >
                      <span
                        className={`w-5 h-5 rounded-full shadow-sm ${
                          settings.spoilerShield
                            ? "bg-[#09090b]"
                            : "bg-[#fafafa]"
                        }`}
                      />
                    </button>
                  </div>

                  <div className="py-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-[13.5px] font-medium text-[#fafafa]">
                        How you like to learn
                      </span>
                      <span className="text-[12px] text-[#71717a]">
                        Shown when you need a study guide
                      </span>
                    </div>
                    <div className="grid grid-cols-3 p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08] gap-1">
                      {(
                        [
                          { id: "video", label: "Videos first" },
                          { id: "balanced", label: "Videos & Guides" },
                          { id: "docs", label: "Guides first" },
                        ] as { id: LearningFormat; label: string }[]
                      ).map((opt) => {
                        const active = settings.learningFormat === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() =>
                              updateSettings({ learningFormat: opt.id })
                            }
                            className={`py-2 px-3 rounded-lg text-[12.5px] font-medium transition-colors cursor-pointer ${
                              active
                                ? "bg-[#fafafa] text-[#09090b] font-semibold"
                                : "text-[#a1a1aa] hover:text-[#fafafa]"
                            }`}
                          >
                            {opt.label}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* SECTION 4: DAILY RESET */}
            {activeSection === "reset" && (
              <section className="space-y-5">
                <div>
                  <h2 className="text-[17px] font-semibold text-[#fafafa]">
                    Daily Reset
                  </h2>
                  <p className="text-[13px] text-[#71717a] mt-0.5">
                    Your Today chat starts fresh every midnight. Yesterday&apos;s
                    problems are remembered so you never get repeats.
                  </p>
                </div>

                <div className="divide-y divide-white/[0.06] border-y border-white/[0.06]">
                  {/* Editable Profile Details */}
                  <div className="py-5 space-y-3.5">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                      <div className="space-y-1.5">
                        <label className="text-[12px] font-medium text-[#a1a1aa]">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={fullNameInput}
                          onChange={(e) => setFullNameInput(e.target.value)}
                          placeholder="Your name"
                          className="w-full rounded-xl bg-[#0e0e12] border border-white/[0.09] focus:border-white/30 px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <label className="text-[12px] font-medium text-[#a1a1aa]">
                          Email Address
                        </label>
                        <input
                          type="email"
                          value={emailInput}
                          onChange={(e) => setEmailInput(e.target.value)}
                          placeholder="you@email.com"
                          className="w-full rounded-xl bg-[#0e0e12] border border-white/[0.09] focus:border-white/30 px-3.5 py-2 font-mono text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                        />
                      </div>
                    </div>
                    <div className="space-y-1.5">
                      <label className="text-[12px] font-medium text-[#a1a1aa]">
                        College / Campus{" "}
                        <span className="text-[#52525b] font-normal">(optional)</span>
                      </label>
                      <input
                        type="text"
                        value={collegeInput}
                        onChange={(e) => setCollegeInput(e.target.value)}
                        placeholder="e.g. NST Blr, IIT Delhi"
                        className="w-full rounded-xl bg-[#0e0e12] border border-white/[0.09] focus:border-white/30 px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="py-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[13.5px] font-medium text-[#fafafa]">
                        Reset timezone
                      </div>
                      <div className="text-[12.5px] text-[#71717a]">
                        Next automatic reset in{" "}
                        <span className="font-mono text-[#d4d4d8]">
                          {timeRemainingLabel}
                        </span>
                      </div>
                    </div>
                    <select
                      aria-label="Daily reset timezone"
                      value={settings.timezone}
                      onChange={(e) =>
                        updateSettings({ timezone: e.target.value })
                      }
                      className="px-3.5 py-2 rounded-xl bg-[#0e0e12] border border-white/[0.1] text-[12.5px] text-[#d4d4d8] focus:outline-none focus:border-white/30"
                    >
                      {TIMEZONES.map((tz) => (
                        <option
                          key={tz.value}
                          value={tz.value}
                          className="bg-[#111114] text-[#fafafa]"
                        >
                          {tz.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="py-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-[13.5px] font-medium text-[#fafafa]">
                        Clear today&apos;s chat now
                      </div>
                      <div className="text-[12.5px] text-[#71717a]">
                        Reset your Today conversation immediately without waiting
                        for midnight.
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={handleClearToday}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg btn-subtle text-[12px] font-medium cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5 text-[#a1a1aa]" />
                      <span>{cleared ? "Cleared ✓" : "Reset Today's Chat"}</span>
                    </button>
                  </div>
                </div>
              </section>
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
