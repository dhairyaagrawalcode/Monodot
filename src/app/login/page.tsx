"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  Lock,
  RefreshCw,
  ShieldCheck,
  Zap,
} from "lucide-react";
import { MonodotMark } from "@/components/app-shell";
import { useMonodot } from "@/context/monodot-context";

export default function ConnectCodeforcesPage() {
  const router = useRouter();
  const { hydrated, profile, settings, setVerifiedAccount } = useMonodot();

  const [googleEmail, setGoogleEmail] = useState("");
  const [editingEmail, setEditingEmail] = useState(false);
  const [handle, setHandle] = useState("");
  const [token, setToken] = useState("monodot-verify-...");
  const [challenge, setChallenge] = useState("");
  const [secondsLeft, setSecondsLeft] = useState(15 * 60);
  const [copied, setCopied] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const fetchChallenge = React.useCallback(async () => {
    try {
      const res = await fetch("/api/cf/verify", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        token?: string;
        challenge?: string;
        expiresInSeconds?: number;
      };
      if (data.token && data.challenge) {
        setToken(data.token);
        setChallenge(data.challenge);
        setSecondsLeft(data.expiresInSeconds ?? 15 * 60);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    if (
      profile.googleEmail &&
      profile.googleEmail !== "usemonodot.dev@gmail.com"
    ) {
      setGoogleEmail((prev) => prev || profile.googleEmail);
    }
    if (profile.handle && profile.handle !== "monodot_demo") {
      setHandle((prev) => prev || profile.handle);
    }
  }, [hydrated, profile.googleEmail, profile.handle]);

  useEffect(() => {
    void fetchChallenge();
  }, [fetchChallenge]);

  useEffect(() => {
    const id = setInterval(() => {
      setSecondsLeft((prev) => {
        if (prev <= 1) {
          void fetchChallenge();
          return 15 * 60;
        }
        return prev - 1;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [fetchChallenge]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(token);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  const runVerification = async () => {
    if (!handle.trim()) {
      setErrorMsg("Please enter your Codeforces username.");
      return;
    }
    setVerifying(true);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/cf/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: handle.trim(),
          token,
          challenge,
          timezone: settings.timezone,
          targetRating: settings.targetRating,
          googleEmail,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not verify that username.");
      }
      setVerifiedAccount(data.profile, data.analytics);
      router.push("/coach");
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Could not connect that username."
      );
    } finally {
      setVerifying(false);
    }
  };

  return (
    <div className="min-h-screen w-full grid grid-cols-1 lg:grid-cols-2 bg-[#050507] text-[#fafafa]">
      {/* LEFT PANEL: SIMPLE 2-STEP CONNECT */}
      <div className="flex flex-col justify-between px-8 sm:px-14 py-8 border-r border-white/[0.06] bg-[#070709]">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-2.5">
            <MonodotMark className="w-7 h-7" />
            <span className="text-[15.5px] font-semibold tracking-[-0.02em]">
              Monodot
            </span>
          </Link>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-[12.5px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Back</span>
          </Link>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3 }}
          className="w-full max-w-[430px] mx-auto py-12 space-y-7"
        >
          {/* Step Indicator */}
          <div className="flex items-center justify-between gap-3">
            {editingEmail ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  setEditingEmail(false);
                }}
                className="flex items-center gap-2 w-full"
              >
                <input
                  type="email"
                  required
                  value={googleEmail}
                  onChange={(e) => setGoogleEmail(e.target.value)}
                  placeholder="you@college.edu"
                  aria-label="Your email address"
                  autoFocus
                  className="flex-1 rounded-lg bg-[#111114] border border-white/15 px-3 py-1.5 font-mono text-[12px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/40"
                />
                <button
                  type="submit"
                  className="px-3 py-1.5 rounded-lg btn-white text-[12px] font-semibold cursor-pointer"
                >
                  Save
                </button>
                <button
                  type="button"
                  onClick={() => setEditingEmail(false)}
                  className="px-2.5 py-1.5 rounded-lg btn-subtle text-[12px] cursor-pointer"
                >
                  Cancel
                </button>
              </form>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => setEditingEmail(true)}
                  title="Click to change email"
                  className="flex items-center gap-2 text-left group cursor-pointer"
                >
                  {googleEmail ? (
                    <CheckCircle2 className="w-4 h-4 text-[#10b981] shrink-0" />
                  ) : (
                    <span className="w-5 h-5 rounded-full bg-white/[0.08] border border-white/[0.16] text-[#d4d4d8] font-mono text-[11px] font-semibold flex items-center justify-center shrink-0">
                      1
                    </span>
                  )}
                  <div>
                    <div className="text-[12px] font-medium text-[#d4d4d8] group-hover:text-white">
                      {googleEmail ? "1. Your email" : "Add your email"}
                    </div>
                    <div className="font-mono text-[11px] text-[#71717a]">
                      {googleEmail || "Optional · Click to set"}
                    </div>
                  </div>
                </button>

                <div className="flex-1 h-px bg-white/[0.08]" />

                <div className="flex items-center gap-2 shrink-0">
                  <span className="w-5 h-5 rounded-full bg-[#fafafa] text-[#09090b] font-mono text-[11px] font-bold flex items-center justify-center">
                    2
                  </span>
                  <span className="text-[12.5px] font-medium text-[#fafafa]">
                    Connect Codeforces
                  </span>
                </div>
              </>
            )}
          </div>

          <div className="space-y-2">
            <h1 className="text-[26px] sm:text-[28px] leading-[1.18] tracking-[-0.03em] font-semibold text-[#fafafa]">
              Connect your Codeforces account
            </h1>
            <p className="text-[13.5px] leading-[21px] text-[#a1a1aa]">
              This lets Monodot see which problems you already solved, track your
              contests, and never give you repeat questions.
            </p>
          </div>

          {/* Handle Input */}
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <label
                htmlFor="cf-handle-input"
                className="block text-[12.5px] font-medium text-[#d4d4d8]"
              >
                Your Codeforces username
              </label>
              <span className="font-mono text-[11px] text-[#52525b]">
                codeforces.com/profile/{handle.trim() || "handle"}
              </span>
            </div>
            <div className="rounded-xl bg-[#111114] border border-white/[0.1] focus-within:border-white/[0.3] px-4 py-3 transition-colors">
              <input
                id="cf-handle-input"
                type="text"
                value={handle}
                onChange={(e) => setHandle(e.target.value)}
                placeholder="e.g. tourist"
                autoComplete="off"
                spellCheck={false}
                className="bg-transparent border-0 p-0 w-full font-mono text-[14px] text-[#fafafa] placeholder:text-[#52525b] focus:ring-0 focus:outline-none"
              />
            </div>
          </div>

          {/* Simple 3-Step Verification */}
          <div className="divide-y divide-white/[0.07] border-y border-white/[0.07]">
            <div className="py-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-[13px] text-[#d4d4d8]">
                  <span className="font-mono text-[11px] text-[#71717a]">
                    1.
                  </span>
                  <span>Copy this temporary code:</span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono text-[11.5px] text-[#71717a] tabular-nums">
                    {mins}:{secs}
                  </span>
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md btn-subtle text-[11.5px] font-medium cursor-pointer"
                  >
                    {copied ? (
                      <>
                        <Check className="w-3 h-3 text-[#10b981]" />
                        <span className="text-[#10b981]">Copied</span>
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
              <code className="inline-block px-3 py-1.5 rounded-lg bg-[#111114] border border-white/[0.12] font-mono text-[13px] text-[#fafafa] select-all">
                {token}
              </code>
            </div>

            <div className="py-4 flex items-start gap-2 text-[13px] text-[#a1a1aa]">
              <span className="font-mono text-[11px] text-[#71717a] mt-0.5">
                2.
              </span>
              <p className="leading-relaxed">
                Paste it into <span className="text-[#fafafa]">First Name</span>{" "}
                or <span className="text-[#fafafa]">Organization</span> on{" "}
                <a
                  href="https://codeforces.com/settings/social"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#fafafa] underline decoration-white/30 underline-offset-4 hover:text-[#38bdf8] inline-flex items-center gap-1"
                >
                  <span>Codeforces Settings</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              </p>
            </div>

            <div className="py-4 flex items-start gap-2 text-[13px] text-[#a1a1aa]">
              <span className="font-mono text-[11px] text-[#71717a] mt-0.5">
                3.
              </span>
              <p>
                Click <span className="text-[#fafafa]">Verify &amp; Start Practicing</span> below{" "}
                <span className="text-[#71717a]">
                  (you can change your name back right after)
                </span>
              </p>
            </div>
          </div>

          {errorMsg && (
            <div className="rounded-xl bg-[#f43f5e]/10 border border-[#f43f5e]/30 px-4 py-3 text-[12.5px] text-[#fb7185]">
              {errorMsg}
            </div>
          )}

          <div className="space-y-2.5">
            <button
              type="button"
              disabled={verifying}
              onClick={() => runVerification()}
              className="w-full py-3 px-5 rounded-xl btn-white text-[13.5px] font-semibold flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
            >
              {verifying ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Checking your Codeforces profile...</span>
                </>
              ) : (
                <>
                  <span>Verify &amp; Start Practicing</span>
                  <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </motion.div>

        <div className="flex items-center justify-center gap-2 text-[12px] text-[#71717a]">
          <Lock className="w-3.5 h-3.5" />
          <span>Read-only public Codeforces data · No password needed.</span>
        </div>
      </div>

      {/* RIGHT PANEL: CALM PREVIEW OF WHAT HAPPENS NEXT */}
      <div className="hidden lg:flex flex-col justify-between p-12 obsidian-hero-bg relative overflow-hidden">
        <div className="flex justify-end">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.04] border border-white/[0.08] text-[11.5px] text-[#a1a1aa]">
            <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
            <span>What Monodot sets up for you</span>
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.08 }}
          className="w-full max-w-[490px] mx-auto rounded-2xl bg-[#0c0c0f]/95 border border-white/[0.09] p-6 shadow-[0_32px_80px_-20px_rgba(0,0,0,0.9)] space-y-6"
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1.5">
              <div className="text-[11.5px] text-[#71717a]">Your Rating Path</div>
              <div className="flex items-baseline gap-2.5 font-mono">
                <span className="text-[15px] text-[#71717a]">1220</span>
                <span className="text-[#52525b]">→</span>
                <span className="text-[18px] font-semibold text-[#fafafa]">
                  1380 Pupil
                </span>
                <span className="text-[#52525b]">→</span>
                <span className="text-[13px] text-[#38bdf8]">1600 Goal</span>
              </div>
            </div>

            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-[11px] text-[#d4d4d8] shrink-0">
              <ShieldCheck className="w-3.5 h-3.5 text-[#10b981]" />
              <span>Your account</span>
            </span>
          </div>

          <div className="rounded-xl bg-[#070709] border border-white/[0.06] p-4">
            <svg viewBox="0 0 420 120" className="w-full h-28 overflow-visible">
              <defs>
                <linearGradient id="authMonoArea" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="rgba(56,189,248,0.22)" />
                  <stop offset="100%" stopColor="rgba(56,189,248,0)" />
                </linearGradient>
              </defs>
              <line
                x1="0"
                y1="28"
                x2="420"
                y2="28"
                stroke="rgba(255,255,255,0.05)"
              />
              <line
                x1="0"
                y1="68"
                x2="420"
                y2="68"
                stroke="rgba(255,255,255,0.05)"
              />
              <path
                d="M 10,96 C 75,88 100,72 155,70 C 215,68 240,56 290,46 C 330,38 355,30 375,26 L 375,112 L 10,112 Z"
                fill="url(#authMonoArea)"
              />
              <path
                d="M 10,96 C 75,88 100,72 155,70 C 215,68 240,56 290,46 C 330,38 355,30 375,26"
                fill="none"
                stroke="#38bdf8"
                strokeWidth="2.2"
                strokeLinecap="round"
              />
              <line
                x1="375"
                y1="26"
                x2="412"
                y2="16"
                stroke="#a1a1aa"
                strokeWidth="1.8"
                strokeDasharray="4 4"
              />
              <circle
                cx="10"
                cy="96"
                r="3.2"
                fill="#070709"
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <circle
                cx="155"
                cy="70"
                r="3.2"
                fill="#070709"
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <circle
                cx="290"
                cy="46"
                r="3.2"
                fill="#070709"
                stroke="#38bdf8"
                strokeWidth="2"
              />
              <circle
                cx="375"
                cy="26"
                r="4.5"
                fill="#fafafa"
                stroke="#38bdf8"
                strokeWidth="2"
              />
            </svg>
          </div>

          <div className="divide-y divide-white/[0.06] text-[13px]">
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#d4d4d8]">
                <CheckCircle2 className="w-4 h-4 text-[#10b981]" />
                <span>Imports your recent contests and solved problems</span>
              </div>
              <span className="text-[11.5px] text-[#34d399]">Auto</span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#d4d4d8]">
                <CheckCircle2 className="w-4 h-4 text-[#10b981]" />
                <span>Finds which topics need practice next</span>
              </div>
              <span className="text-[11.5px] text-[#34d399]">Auto</span>
            </div>
            <div className="py-2.5 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-[#d4d4d8]">
                <RefreshCw className="w-4 h-4 text-[#38bdf8]" />
                <span>Skips problems you already solved</span>
              </div>
              <span className="text-[11.5px] text-[#fafafa]">Ready</span>
            </div>
          </div>
        </motion.div>

        <blockquote className="max-w-[490px] mx-auto pl-4 border-l-2 border-white/20 space-y-1">
          <p className="text-[13.5px] italic text-[#a1a1aa] leading-relaxed">
            &ldquo;I stopped wasting an hour picking random questions and just
            solved 2 focused problems every day.&rdquo;
          </p>
          <footer className="text-[11.5px] text-[#71717a]">
            — +210 rating in 6 weeks
          </footer>
        </blockquote>
      </div>
    </div>
  );
}
