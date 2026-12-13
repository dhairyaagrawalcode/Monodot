"use client";

import React, { useEffect, useRef } from "react";

const FLOATING_STARS = [
  { left: "12%", top: "14%", size: 2, delay: "0s", duration: "7s" },
  { left: "26%", top: "28%", size: 1.5, delay: "1.4s", duration: "9s" },
  { left: "41%", top: "11%", size: 2, delay: "2.8s", duration: "8s" },
  { left: "58%", top: "19%", size: 1.5, delay: "0.7s", duration: "10s" },
  { left: "73%", top: "12%", size: 2, delay: "3.2s", duration: "7.5s" },
  { left: "86%", top: "24%", size: 1.5, delay: "1.9s", duration: "8.5s" },
  { left: "18%", top: "52%", size: 1.5, delay: "2.1s", duration: "9.5s" },
  { left: "82%", top: "48%", size: 2, delay: "0.4s", duration: "8s" },
  { left: "33%", top: "68%", size: 1.5, delay: "3.6s", duration: "11s" },
  { left: "67%", top: "74%", size: 2, delay: "1.1s", duration: "9s" },
  { left: "9%", top: "82%", size: 1.5, delay: "2.5s", duration: "8.5s" },
  { left: "91%", top: "79%", size: 1.5, delay: "0.9s", duration: "10s" },
];

export function LandingBackground() {
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const prefersReduced =
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false;
    if (prefersReduced) return;

    let rafId = 0;
    let targetX = window.innerWidth * 0.5;
    let targetY = 260;
    let currentX = targetX;
    let currentY = targetY;

    const handlePointerMove = (e: PointerEvent) => {
      targetX = e.clientX;
      targetY = e.clientY;
    };

    const tick = () => {
      currentX += (targetX - currentX) * 0.08;
      currentY += (targetY - currentY) * 0.08;
      el.style.setProperty("--mx", `${currentX.toFixed(1)}px`);
      el.style.setProperty("--my", `${currentY.toFixed(1)}px`);
      rafId = window.requestAnimationFrame(tick);
    };

    window.addEventListener("pointermove", handlePointerMove, {
      passive: true,
    });
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <div
      ref={containerRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden"
    >
      {/* 1. Base Obsidian Dot-Matrix Field */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.14) 1px, transparent 1px)",
          backgroundSize: "24px 24px",
          maskImage:
            "radial-gradient(ellipse 90% 75% at 50% 25%, black 25%, rgba(0,0,0,0.35) 70%, transparent 100%)",
          WebkitMaskImage:
            "radial-gradient(ellipse 90% 75% at 50% 25%, black 25%, rgba(0,0,0,0.35) 70%, transparent 100%)",
        }}
      />

      {/* 2. Interactive Illuminated Dots Following Cursor */}
      <div
        className="absolute inset-0"
        style={{
          backgroundImage:
            "radial-gradient(rgba(255,255,255,0.42) 1.2px, transparent 1.2px)",
          backgroundSize: "24px 24px",
          maskImage:
            "radial-gradient(240px circle at var(--mx, 50%) var(--my, 240px), black 0%, transparent 80%)",
          WebkitMaskImage:
            "radial-gradient(240px circle at var(--mx, 50%) var(--my, 240px), black 0%, transparent 80%)",
        }}
      />

      {/* 3. Slow Volumetric Silver & Ice-Sky Ambient Orbs */}
      <div className="monodot-orb-primary absolute -top-44 left-1/2 -translate-x-1/2 w-[760px] h-[420px] rounded-full blur-[110px]" />
      <div className="monodot-orb-secondary absolute top-[18%] -left-44 w-[520px] h-[520px] rounded-full blur-[120px]" />
      <div className="monodot-orb-tertiary absolute top-[32%] -right-44 w-[500px] h-[500px] rounded-full blur-[120px]" />

      {/* 4. Soft Cursor Ambient Glow */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(480px circle at var(--mx, 50%) var(--my, 240px), rgba(255, 255, 255, 0.045), rgba(56, 189, 248, 0.02) 40%, transparent 72%)",
        }}
      />

      {/* 5. Calm Twinkling Micro-Dots */}
      {FLOATING_STARS.map((star, idx) => (
        <span
          key={idx}
          className="monodot-star absolute rounded-full bg-white/60"
          style={{
            left: star.left,
            top: star.top,
            width: `${star.size}px`,
            height: `${star.size}px`,
            animationDelay: star.delay,
            animationDuration: star.duration,
          }}
        />
      ))}
    </div>
  );
}
