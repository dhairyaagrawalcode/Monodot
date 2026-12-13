"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import QRCode from "qrcode";
import { Check, Coffee, Copy, ExternalLink, Heart, Smartphone, X } from "lucide-react";

const COFFEE_EVENT = "monodot-open-coffee-modal";

export function triggerCoffeeModal() {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent(COFFEE_EVENT));
  }
}

const COFFEE_TIERS = [
  { cups: 1, amount: 49, label: "1 Coffee", note: "~150 AI prompts" },
  { cups: 2, amount: 99, label: "2 Coffees", note: "Keeps a batch live" },
  { cups: 5, amount: 199, label: "5 Coffees", note: "Server supporter" },
];

export function SupportCoffeeModal() {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState(49);
  const [qrDataUrl, setQrDataUrl] = useState<string>("");
  const [copiedUpi, setCopiedUpi] = useState(false);

  const upiId = process.env.NEXT_PUBLIC_UPI_ID?.trim() || "";
  const upiName = process.env.NEXT_PUBLIC_UPI_NAME?.trim() || "Monodot";
  const bmcUrl = process.env.NEXT_PUBLIC_BUYMEACOFFEE_URL?.trim() || "";

  const upiUri = useMemo(() => {
    if (!upiId) return "";
    const safeAmt = Math.max(1, Math.min(50000, Math.round(amount || 49)));
    return `upi://pay?pa=${encodeURIComponent(upiId)}&pn=${encodeURIComponent(
      upiName
    )}&am=${safeAmt}&cu=INR&tn=${encodeURIComponent(
      "Buy Me a Coffee - Monodot"
    )}`;
  }, [upiId, upiName, amount]);

  useEffect(() => {
    const onOpen = () => setOpen(true);
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener(COFFEE_EVENT, onOpen);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener(COFFEE_EVENT, onOpen);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  useEffect(() => {
    if (!open || !upiUri) {
      setQrDataUrl("");
      return;
    }
    let active = true;
    QRCode.toDataURL(upiUri, {
      width: 220,
      margin: 2,
      color: {
        dark: "#09090b",
        light: "#ffffff",
      },
    })
      .then((url) => {
        if (active) setQrDataUrl(url);
      })
      .catch(() => {
        if (active) setQrDataUrl("");
      });
    return () => {
      active = false;
    };
  }, [open, upiUri]);

  const handleCopyUpi = async () => {
    if (!upiId) return;
    try {
      await navigator.clipboard.writeText(upiId);
      setCopiedUpi(true);
      setTimeout(() => setCopiedUpi(false), 1800);
    } catch {}
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.16 }}
          onClick={() => setOpen(false)}
          className="fixed inset-0 z-[75] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label="Buy Me a Coffee"
            initial={{ opacity: 0, scale: 0.96, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 8 }}
            transition={{ duration: 0.18 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-[440px] rounded-2xl bg-[#0e0e12] border border-white/[0.1] p-6 space-y-5 shadow-[0_32px_90px_rgba(0,0,0,0.85)]"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#f59e0b]/12 border border-[#f59e0b]/30 flex items-center justify-center shrink-0">
                  <Coffee className="w-5 h-5 text-[#fbbf24]" />
                </div>
                <div>
                  <h2 className="text-[16px] font-semibold text-[#fafafa] tracking-[-0.015em]">
                    Buy Me a Coffee
                  </h2>
                  <p className="text-[12px] text-[#71717a]">
                    Help keep Monodot 100% free for everyone
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close"
                className="w-8 h-8 rounded-lg text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.06] flex items-center justify-center transition-colors cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-[13px] leading-[20px] text-[#a1a1aa]">
              Monodot is built for everyone who struggles to find the right problems to practice and wants to maximize their potential on Codeforces — zero ads, zero paywalls. If it helped you upsolve a contest or stay consistent, a coffee helps cover AI &amp; server costs.
            </p>

            {/* Student-friendly INR Tier Selector */}
            <div className="grid grid-cols-3 gap-2">
              {COFFEE_TIERS.map((tier) => {
                const active = amount === tier.amount;
                return (
                  <button
                    key={tier.amount}
                    type="button"
                    onClick={() => setAmount(tier.amount)}
                    className={`rounded-xl p-3 text-left border transition-all cursor-pointer ${
                      active
                        ? "bg-white/[0.08] border-white/[0.26] text-[#fafafa]"
                        : "bg-[#09090c] border-white/[0.07] hover:border-white/[0.16] text-[#a1a1aa]"
                    }`}
                  >
                    <div className="text-[13px] font-semibold text-[#fafafa]">
                      {tier.label}
                    </div>
                    <div className="font-mono text-[12px] text-[#fbbf24] mt-0.5">
                      ₹{tier.amount}
                    </div>
                    <div className="text-[10.5px] text-[#71717a] mt-1 leading-[14px]">
                      {tier.note}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Direct UPI QR + 1-Tap Pay (Zero PAN, 0% Fees) */}
            {upiId ? (
              <div className="rounded-xl bg-[#09090c] border border-white/[0.08] p-4 space-y-3.5">
                <div className="flex flex-col items-center gap-2.5">
                  {qrDataUrl ? (
                    <div className="p-2.5 rounded-xl bg-white shadow-sm">
                      <img
                        src={qrDataUrl}
                        alt={`Scan to pay ₹${amount} via UPI`}
                        className="w-[156px] h-[156px] block"
                      />
                    </div>
                  ) : (
                    <div className="w-[176px] h-[176px] rounded-xl bg-white/[0.04] animate-pulse" />
                  )}
                  <div className="text-[11.5px] text-[#a1a1aa] text-center">
                    Scan with <strong className="text-[#fafafa]">GPay, PhonePe, Paytm</strong> or any UPI app to send{" "}
                    <span className="font-mono text-[#fbbf24]">₹{amount}</span>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row gap-2">
                  <a
                    href={upiUri}
                    className="flex-1 py-2 px-3.5 rounded-xl btn-white text-[12.5px] font-semibold flex items-center justify-center gap-1.5"
                  >
                    <Smartphone className="w-3.5 h-3.5" />
                    <span>Pay ₹{amount} via UPI</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => void handleCopyUpi()}
                    className="py-2 px-3.5 rounded-xl bg-white/[0.05] hover:bg-white/[0.09] border border-white/[0.1] text-[12px] text-[#e4e4e7] inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    {copiedUpi ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#34d399]" />
                        <span className="text-[#34d399]">Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span className="font-mono text-[11.5px] truncate max-w-[130px]">
                          {upiId}
                        </span>
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                <a
                  href={bmcUrl || "https://buymeacoffee.com/monodot"}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-2.5 px-4 rounded-xl btn-white text-[13px] font-semibold flex items-center justify-center gap-2"
                >
                  <Coffee className="w-4 h-4" />
                  <span>Support Monodot (₹{amount})</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-70" />
                </a>
                <a
                  href="mailto:usemonodot.dev@gmail.com?subject=Supporting%20Monodot"
                  className="w-full py-2 px-3.5 rounded-xl bg-[#09090c] hover:bg-white/[0.04] border border-white/[0.08] text-[12px] text-[#a1a1aa] hover:text-[#fafafa] flex items-center justify-center gap-1.5 transition-colors"
                >
                  <span>Questions or club sponsorship? usemonodot.dev@gmail.com</span>
                </a>
              </div>
            )}

            {/* Optional Global Buy Me a Coffee fallback when configured */}
            {bmcUrl && (
              <a
                href={bmcUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full py-2 px-3.5 rounded-xl btn-subtle text-[12px] font-medium flex items-center justify-center gap-1.5"
              >
                <span>Outside India? Support via Buy Me a Coffee</span>
                <ExternalLink className="w-3 h-3 opacity-70" />
              </a>
            )}

            <div className="flex items-center justify-between pt-1 text-[11.5px] text-[#52525b]">
              <span className="inline-flex items-center gap-1">
                <Heart className="w-3 h-3 text-[#fb7185]" />
                <span>0% fees · Keeps Monodot free</span>
              </span>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-[#71717a] hover:text-[#fafafa] transition-colors cursor-pointer"
              >
                Maybe later
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
