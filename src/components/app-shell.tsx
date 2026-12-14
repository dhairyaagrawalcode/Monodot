"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { motion, Reorder, useDragControls } from "framer-motion";
import {
  BarChart3,
  Bookmark,
  Code2,
  Coffee,
  Flame,
  GitBranch,
  GripVertical,
  HelpCircle,
  PanelLeftClose,
  PanelLeftOpen,
  RefreshCw,
  Search,
  Settings,
  Sparkles,
} from "lucide-react";
import { useMonodot } from "@/context/monodot-context";
import { triggerCommandPalette } from "@/components/command-palette";
import { triggerHelpModal } from "@/components/help-feedback-modal";
import { triggerCoffeeModal } from "@/components/support-coffee-modal";
import {
  ActivitySummary,
  buildRealActivitySummary,
  resolveSolvedByDay,
} from "@/lib/cf/activity";

interface AppShellProps {
  topBarLeft?: React.ReactNode;
  topBarRight?: React.ReactNode;
  children: React.ReactNode;
}

const EMPTY_WEEK_DAYS = [
  { dateKey: "d0", label: "M", count: 0, isToday: false },
  { dateKey: "d1", label: "T", count: 0, isToday: false },
  { dateKey: "d2", label: "W", count: 0, isToday: false },
  { dateKey: "d3", label: "T", count: 0, isToday: false },
  { dateKey: "d4", label: "F", count: 0, isToday: false },
  { dateKey: "d5", label: "S", count: 0, isToday: false },
  { dateKey: "d6", label: "S", count: 0, isToday: true },
];

export function MonodotMark({ className = "w-7 h-7" }: { className?: string }) {
  return (
    <img
      src="/monodot-logo-circle.png"
      alt="Monodot"
      className={`${className} rounded-full object-cover shrink-0`}
    />
  );
}

const DEFAULT_SIDEBAR_WIDTH = 228;
const MIN_SIDEBAR_WIDTH = 192;
const COLLAPSED_SIDEBAR_WIDTH = 60;
const NAV_ORDER_STORAGE_KEY = "monodot_nav_order_v1";
const DEFAULT_NAV_ORDER = [
  "/coach",
  "/roadmap",
  "/analysis",
  "/solved",
  "/upsolve",
  "/settings",
];

// Persist last computed activity summary & entrance flag across AppShell remounts on route switches
let cachedActivitySummary: ActivitySummary | null = null;
let hasPlayedSidebarEntrance = false;
let cachedNavOrder: string[] | null = null;

interface NavItemDef {
  href: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  badge?: number;
}

function ReorderableNavItem({
  item,
  active,
  effectiveCollapsed,
}: {
  item: NavItemDef;
  active: boolean;
  effectiveCollapsed: boolean;
}) {
  const dragControls = useDragControls();
  const Icon = item.icon;

  return (
    <Reorder.Item
      value={item.href}
      dragListener={false}
      dragControls={dragControls}
      layout="position"
      transition={{ type: "spring", stiffness: 520, damping: 38 }}
      whileDrag={{
        scale: 1.025,
        zIndex: 30,
        boxShadow: "0 12px 30px rgba(0, 0, 0, 0.65)",
      }}
      className="group/nav relative rounded-xl list-none"
    >
      <div
        className={`relative w-full h-9 pl-[13px] pr-2 rounded-xl flex items-center justify-between text-[13px] font-medium transition-colors border overflow-hidden whitespace-nowrap ${
          active
            ? "text-[#fafafa] bg-white/[0.08] border-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
            : "text-[#a1a1aa] hover:text-[#fafafa] border-transparent hover:bg-white/[0.04]"
        }`}
      >
        <Link
          href={item.href}
          draggable={false}
          aria-current={active ? "page" : undefined}
          title={effectiveCollapsed ? item.label : undefined}
          className="flex items-center gap-3 min-w-0 flex-1 h-full"
        >
          <Icon
            className={`w-4 h-4 shrink-0 ${
              active ? "text-[#fafafa]" : "text-[#71717a]"
            }`}
          />
          <span
            className={`truncate transition-opacity duration-[180ms] ${
              effectiveCollapsed ? "opacity-0" : "opacity-100"
            }`}
          >
            {item.label}
          </span>
        </Link>

        <div className="flex items-center gap-1 shrink-0">
          {typeof item.badge === "number" && item.badge > 0 && (
            <>
              <span
                className={`absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-[#38bdf8] transition-opacity duration-[180ms] pointer-events-none ${
                  effectiveCollapsed ? "opacity-100" : "opacity-0"
                }`}
              />
              <span
                className={`px-1.5 py-0.5 rounded-md bg-white/[0.07] font-mono text-[10.5px] text-[#d4d4d8] tabular-nums shrink-0 transition-opacity duration-[180ms] ${
                  effectiveCollapsed ? "opacity-0" : "opacity-100"
                }`}
              >
                {item.badge}
              </span>
            </>
          )}

          {!effectiveCollapsed && (
            <button
              type="button"
              aria-label={`Drag to reorder ${item.label}`}
              title="Drag to reorder"
              onPointerDown={(e) => {
                e.preventDefault();
                dragControls.start(e);
              }}
              className="p-1 -mr-0.5 rounded-md text-[#52525b] hover:text-[#d4d4d8] opacity-0 group-hover/nav:opacity-100 transition-opacity cursor-grab active:cursor-grabbing touch-none"
            >
              <GripVertical className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>
    </Reorder.Item>
  );
}

export function AppShell({ topBarLeft, topBarRight, children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const {
    hydrated,
    isDeviceLoggedIn,
    accountSuspended,
    adminConfig,
    signOutDevice,
    profile,
    analytics,
    bookmarks,
    settings,
    isSyncing,
    syncCodeforcesNow,
    sidebarCollapsed: collapsed,
    setSidebarCollapsed: setCollapsed,
    sidebarWidth,
    setSidebarWidth,
  } = useMonodot();
  const [isResizing, setIsResizing] = useState(false);
  const [isToggling, setIsToggling] = useState(false);
  const [entrancePhase, setEntrancePhase] = useState<
    "closed" | "opening" | "done"
  >(() => (hasPlayedSidebarEntrance ? "done" : "closed"));
  const toggleTimerRef = useRef<number | null>(null);
  const [activitySummary, setActivitySummary] = useState<ActivitySummary | null>(
    () => cachedActivitySummary
  );
  const dragStartRef = useRef<{ startX: number; startWidth: number } | null>(
    null
  );

  // No demo workspace — require a connected Codeforces account on all workspace routes
  useEffect(() => {
    if (hydrated && !isDeviceLoggedIn) {
      router.replace("/login");
    }
  }, [hydrated, isDeviceLoggedIn, router]);

  // Smoothly open sidebar from closed (60px) -> saved width on fresh page load / refresh
  // (StrictMode-safe: only mark entrance played once the width expansion actually runs)
  useEffect(() => {
    if (!hydrated) return;

    if (hasPlayedSidebarEntrance) {
      document.documentElement.style.setProperty(
        "--monodot-sidebar-w",
        `${collapsed ? COLLAPSED_SIDEBAR_WIDTH : sidebarWidth}px`
      );
      if (collapsed) {
        document.documentElement.setAttribute("data-sidebar-collapsed", "1");
      } else {
        document.documentElement.removeAttribute("data-sidebar-collapsed");
      }
      setEntrancePhase("done");
      return;
    }

    if (collapsed) {
      hasPlayedSidebarEntrance = true;
      setEntrancePhase("done");
      return;
    }

    let raf = 0;
    const startTimer = window.setTimeout(() => {
      hasPlayedSidebarEntrance = true;
      setEntrancePhase("opening");
      raf = window.requestAnimationFrame(() => {
        document.documentElement.style.setProperty(
          "--monodot-sidebar-w",
          `${sidebarWidth}px`
        );
        document.documentElement.removeAttribute("data-sidebar-collapsed");
      });
    }, 90);

    const doneTimer = window.setTimeout(() => {
      setEntrancePhase("done");
    }, 1020);

    return () => {
      window.clearTimeout(startTimer);
      if (raf) window.cancelAnimationFrame(raf);
      window.clearTimeout(doneTimer);
    };
  }, [hydrated, collapsed, sidebarWidth]);

  const effectiveCollapsed = collapsed || entrancePhase === "closed";
  const animateWidth = (isToggling || entrancePhase === "opening") && !isResizing;

  // Compute real last-7-day dots & true consecutive streak client-side (unique accepted problems)
  useEffect(() => {
    const uniqueSolvedMap = resolveSolvedByDay(
      analytics.solvedByDay,
      analytics.solvedSubmissions,
      settings.timezone
    );
    const next = buildRealActivitySummary(uniqueSolvedMap, settings.timezone);
    cachedActivitySummary = next;
    setActivitySummary(next);
  }, [analytics.solvedByDay, analytics.solvedSubmissions, settings.timezone]);

  useEffect(() => {
    return () => {
      if (toggleTimerRef.current) window.clearTimeout(toggleTimerRef.current);
    };
  }, []);

  const getMaxSidebarWidth = useCallback(() => {
    if (typeof window === "undefined") return 360;
    return Math.max(MIN_SIDEBAR_WIDTH, Math.floor(window.innerWidth * 0.25));
  }, []);

  // Keep width within 1/4 viewport if the browser window shrinks
  useEffect(() => {
    const handleViewportResize = () => {
      const maxW = getMaxSidebarWidth();
      setSidebarWidth((prev) => (prev > maxW ? maxW : prev));
    };
    window.addEventListener("resize", handleViewportResize);
    return () => window.removeEventListener("resize", handleViewportResize);
  }, [getMaxSidebarWidth, setSidebarWidth]);

  const toggleCollapsed = () => {
    setIsToggling(true);
    if (toggleTimerRef.current) window.clearTimeout(toggleTimerRef.current);
    toggleTimerRef.current = window.setTimeout(() => {
      setIsToggling(false);
    }, 450);
    setCollapsed((prev) => !prev);
  };

  // Smooth pointer drag resizing
  useEffect(() => {
    if (!isResizing) return;

    const handlePointerMove = (e: PointerEvent) => {
      const drag = dragStartRef.current;
      if (!drag) return;
      const maxW = getMaxSidebarWidth();
      const raw = drag.startWidth + (e.clientX - drag.startX);

      // Snap to collapsed if dragged far left
      if (raw < 120) {
        setCollapsed(true);
        return;
      }

      setCollapsed(false);
      const nextWidth = Math.max(MIN_SIDEBAR_WIDTH, Math.min(maxW, Math.round(raw)));
      setSidebarWidth(nextWidth);
    };

    const handlePointerUp = () => {
      setIsResizing(false);
      dragStartRef.current = null;
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
    };

    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);

    return () => {
      document.body.style.cursor = "";
      document.body.style.userSelect = "";
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [isResizing, getMaxSidebarWidth, setCollapsed, setSidebarWidth]);

  const handleResizePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragStartRef.current = {
      startX: e.clientX,
      startWidth: collapsed ? COLLAPSED_SIDEBAR_WIDTH : sidebarWidth,
    };
    setIsResizing(true);
  };

  const handleResizeDoubleClick = () => {
    setCollapsed(false);
    setSidebarWidth(Math.min(DEFAULT_SIDEBAR_WIDTH, getMaxSidebarWidth()));
  };

  const bookmarkCount = bookmarks.length;

  const solvedToday = analytics.solvedTodayCount;
  const dailyGoal = settings.dailyProblemGoal;
  const goalPct = Math.min(
    100,
    Math.round((solvedToday / Math.max(1, dailyGoal)) * 100)
  );
  const streakDays = activitySummary?.currentStreak ?? 0;
  const last7Days = activitySummary?.last7Days ?? EMPTY_WEEK_DAYS;

  const [navOrder, setNavOrder] = useState<string[]>(
    () => cachedNavOrder ?? DEFAULT_NAV_ORDER
  );

  useEffect(() => {
    try {
      const raw = localStorage.getItem(NAV_ORDER_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          const valid = parsed.filter((h): h is string =>
            DEFAULT_NAV_ORDER.includes(h)
          );
          const merged = [
            ...valid,
            ...DEFAULT_NAV_ORDER.filter((h) => !valid.includes(h)),
          ];
          cachedNavOrder = merged;
          setNavOrder(merged);
        }
      }
    } catch {}
  }, []);

  const persistNavOrder = useCallback((next: string[]) => {
    cachedNavOrder = next;
    setNavOrder(next);
    try {
      localStorage.setItem(NAV_ORDER_STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const baseNavItems: NavItemDef[] = [
    { href: "/coach", label: "Today", icon: Sparkles },
    {
      href: "/roadmap",
      label: "Roadmap",
      icon: GitBranch,
    },
    {
      href: "/analysis",
      label: "My Progress",
      icon: BarChart3,
    },
    {
      href: "/solved",
      label: "Solved",
      icon: Code2,
    },
    ...(adminConfig.enableBookmarks !== false
      ? [
          {
            href: "/upsolve",
            label: "Bookmarks",
            icon: Bookmark,
            badge: bookmarkCount,
          },
        ]
      : []),
    {
      href: "/settings",
      label: "Settings",
      icon: Settings,
    },
  ];

  const navItems = useMemo(() => {
    const map = new Map(baseNavItems.map((item) => [item.href, item]));
    return navOrder
      .map((href) => map.get(href))
      .filter((x): x is NavItemDef => Boolean(x));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navOrder, bookmarkCount]);

  if (hydrated && !isDeviceLoggedIn) {
    return <div className="h-screen w-full bg-[#050507]" />;
  }

  if (hydrated && accountSuspended.suspended) {
    return (
      <div className="h-screen w-full bg-[#050507] text-[#fafafa] flex items-center justify-center p-6">
        <div className="max-w-[440px] w-full rounded-2xl bg-[#0e0e12] border border-[#f43f5e]/30 p-7 space-y-4 text-center shadow-2xl">
          <div className="w-11 h-11 rounded-full bg-[#f43f5e]/15 border border-[#f43f5e]/30 text-[#fb7185] font-mono text-[18px] font-bold flex items-center justify-center mx-auto">
            !
          </div>
          <h1 className="text-[19px] font-semibold text-[#fafafa]">
            Account Suspended
          </h1>
          <p className="text-[13px] leading-[20px] text-[#a1a1aa]">
            Your Monodot access for{" "}
            <strong className="font-mono text-[#fafafa]">
              {profile.handle}
            </strong>{" "}
            has been suspended by an administrator.
            {accountSuspended.reason ? (
              <span className="block mt-2 px-3 py-2 rounded-xl bg-white/[0.04] border border-white/[0.08] text-[#fda4af]">
                Reason: {accountSuspended.reason}
              </span>
            ) : null}
          </p>
          <button
            type="button"
            onClick={signOutDevice}
            className="w-full py-2.5 px-4 rounded-xl btn-subtle text-[12.5px] font-medium cursor-pointer"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  if (hydrated && adminConfig.maintenanceMode) {
    return (
      <div className="h-screen w-full bg-[#050507] text-[#fafafa] flex items-center justify-center p-6">
        <div className="max-w-[440px] w-full rounded-2xl bg-[#0e0e12] border border-white/[0.1] p-7 space-y-4 text-center shadow-2xl">
          <div className="flex justify-center">
            <MonodotMark className="w-10 h-10" />
          </div>
          <h1 className="text-[19px] font-semibold text-[#fafafa]">
            Monodot is Under Maintenance
          </h1>
          <p className="text-[13px] leading-[20px] text-[#a1a1aa]">
            We&apos;re deploying a quick upgrade to keep your Codeforces training fast and reliable. Please check back in a few minutes.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-[#050507] text-[#fafafa] flex p-2 overflow-hidden">
      {/* Clean, Effortless Resizable Left Navigation Rail */}
      <aside
        style={{
          width: "var(--monodot-sidebar-w, 60px)",
          maxWidth: "25vw",
        }}
        className={`shrink-0 flex flex-col justify-between py-2 px-2 select-none overflow-hidden ${
          isResizing || !hydrated
            ? "transition-none"
            : entrancePhase === "opening"
              ? "transition-[width] duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width]"
              : "transition-[width] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[width]"
        } ${!hydrated ? "monodot-prehydrate-hide" : ""}`}
      >
        <div className="space-y-3">
          {/* Brand Header (Logo fades smoothly out; toggle button glides into center) */}
          <div className="h-9 flex items-center justify-between pt-0.5">
            <Link
              href="/"
              title="Monodot Home"
              aria-hidden={effectiveCollapsed}
              tabIndex={effectiveCollapsed ? -1 : 0}
              className={`flex items-center gap-2.5 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-[220ms] ease-[cubic-bezier(0.22,1,0.36,1)] ${
                effectiveCollapsed
                  ? "max-w-0 opacity-0 pointer-events-none"
                  : "max-w-[160px] opacity-100 pl-1"
              }`}
            >
              <MonodotMark />
              <span className="text-[15px] font-semibold tracking-[-0.02em] text-[#fafafa]">
                Monodot
              </span>
            </Link>
            <button
              type="button"
              onClick={toggleCollapsed}
              title={effectiveCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={effectiveCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              className={`h-9 rounded-xl text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.06] flex items-center justify-center transition-[width,background-color,color] duration-[240ms] ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer shrink-0 ${
                effectiveCollapsed ? "w-11" : "w-8"
              }`}
            >
              {effectiveCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Search / Quick Jump (Icon stays anchored; label fades cleanly) */}
          <button
            type="button"
            onClick={triggerCommandPalette}
            title="Search (⌘K)"
            aria-label="Search"
            className="w-full h-9 pl-[13px] pr-2.5 rounded-lg bg-white/[0.03] border border-white/[0.07] hover:border-white/[0.15] flex items-center justify-between text-[12px] text-[#71717a] hover:text-[#d4d4d8] transition-colors cursor-pointer overflow-hidden whitespace-nowrap"
          >
            <span className="inline-flex items-center gap-2.5 min-w-0">
              <Search className="w-4 h-4 shrink-0" />
              <span
                className={`transition-opacity duration-[180ms] ${
                  effectiveCollapsed ? "opacity-0" : "opacity-100"
                }`}
              >
                Search...
              </span>
            </span>
            <kbd
              className={`font-mono text-[10px] text-[#71717a] shrink-0 transition-opacity duration-[180ms] ${
                effectiveCollapsed ? "opacity-0" : "opacity-100"
              }`}
            >
              ⌘K
            </kbd>
          </button>

          {/* Spring-Animated Reorderable Primary Nav (Zero browser link drag ghost!) */}
          <nav aria-label="Main Navigation">
            <Reorder.Group
              axis="y"
              values={navOrder}
              onReorder={persistNavOrder}
              className="space-y-0.5"
            >
              {navItems.map((item) => (
                <ReorderableNavItem
                  key={item.href}
                  item={item}
                  active={pathname.startsWith(item.href)}
                  effectiveCollapsed={effectiveCollapsed}
                />
              ))}
            </Reorder.Group>
          </nav>
        </div>

        {/* Calm Bottom Habit Strip + Account */}
        <div className="space-y-2 pt-2.5 border-t border-white/[0.06]">
          <div className="space-y-0.5">
            {/* Buy Me a Coffee Support Trigger */}
            <button
              type="button"
              onClick={() => triggerCoffeeModal()}
              title="Buy Me a Coffee — Support Monodot"
              className="w-full h-8 pl-[13px] pr-2.5 rounded-xl flex items-center gap-3 text-[12.5px] text-[#71717a] hover:text-[#fbbf24] hover:bg-white/[0.04] transition-colors overflow-hidden whitespace-nowrap cursor-pointer"
            >
              <Coffee className="w-4 h-4 shrink-0" />
              <span
                className={`truncate transition-opacity duration-[180ms] ${
                  effectiveCollapsed ? "opacity-0" : "opacity-100"
                }`}
              >
                Buy Me a Coffee
              </span>
            </button>

            {/* Help & Report Issue Trigger */}
            <button
              type="button"
              onClick={() => triggerHelpModal("issue")}
              title="Help & Report an Issue"
              className="w-full h-8 pl-[13px] pr-2.5 rounded-xl flex items-center gap-3 text-[12.5px] text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.04] transition-colors overflow-hidden whitespace-nowrap cursor-pointer"
            >
              <HelpCircle className="w-4 h-4 shrink-0" />
              <span
                className={`truncate transition-opacity duration-[180ms] ${
                  effectiveCollapsed ? "opacity-0" : "opacity-100"
                }`}
              >
                Help &amp; Issues
              </span>
            </button>
          </div>

          {/* Quiet Strava-Style Daily Habit Tracker (Skeleton until hydrated — zero demo flash) */}
          <div
            className={`relative rounded-xl bg-[#0c0c0f] border border-white/[0.07] overflow-hidden ${
              isResizing || !hydrated
                ? "transition-none"
                : entrancePhase === "opening"
                  ? "transition-[height] duration-[850ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
                  : "transition-[height] duration-[380ms] ease-[cubic-bezier(0.22,1,0.36,1)]"
            } ${effectiveCollapsed ? "h-11" : "h-[112px]"}`}
          >
            {!hydrated ? (
              <div className="p-3 space-y-2.5 animate-pulse">
                <div className="flex items-center justify-between">
                  <div className="h-3 w-20 rounded bg-white/[0.07]" />
                  <div className="h-3 w-8 rounded bg-white/[0.07]" />
                </div>
                <div className="space-y-1.5">
                  <div className="h-1.5 w-full rounded-full bg-white/[0.07]" />
                  <div className="flex items-center justify-between">
                    <div className="h-2.5 w-16 rounded bg-white/[0.05]" />
                    <div className="h-2.5 w-7 rounded bg-white/[0.05]" />
                  </div>
                </div>
                <div className="grid grid-cols-7 gap-1 pt-0.5">
                  {Array.from({ length: 7 }).map((_, idx) => (
                    <div key={idx} className="flex justify-center">
                      <span className="w-4 h-4 rounded-full bg-white/[0.06]" />
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="h-full"
              >
                {/* Collapsed compact streak badge */}
                <Link
                  href="/coach"
                  tabIndex={effectiveCollapsed ? 0 : -1}
                  aria-hidden={!effectiveCollapsed}
                  title={`Today's Goal: ${solvedToday} of ${dailyGoal} solved · ${streakDays}d streak`}
                  className={`absolute inset-0 flex flex-col items-center justify-center gap-0.5 transition-opacity duration-[180ms] ${
                    effectiveCollapsed
                      ? "opacity-100 pointer-events-auto"
                      : "opacity-0 pointer-events-none"
                  }`}
                >
                  <Flame
                    className={`w-3.5 h-3.5 ${
                      streakDays > 0 ? "text-[#34d399]" : "text-[#52525b]"
                    }`}
                  />
                  <span className="font-mono text-[9.5px] leading-none text-[#a1a1aa] tabular-nums">
                    {streakDays}d
                  </span>
                </Link>

                {/* Expanded full habit card (fixed min-width so dots never squish during width glide) */}
                <div
                  aria-hidden={effectiveCollapsed}
                  className={`p-3 space-y-2.5 min-w-[176px] whitespace-nowrap transition-opacity duration-[180ms] ${
                    effectiveCollapsed
                      ? "opacity-0 pointer-events-none"
                      : "opacity-100 pointer-events-auto"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-[11.5px] font-medium text-[#d4d4d8]">
                      Today&apos;s Goal
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[11px] ${
                        streakDays > 0 ? "text-[#34d399]" : "text-[#71717a]"
                      }`}
                    >
                      <Flame className="w-3 h-3" />
                      <span>{streakDays}d</span>
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="w-full h-1.5 rounded-full bg-white/[0.07] overflow-hidden">
                      <div
                        className="h-full rounded-full bg-[#10b981]"
                        style={{ width: `${goalPct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#71717a] tabular-nums">
                      <span>
                        {solvedToday} of {dailyGoal} solved
                      </span>
                      <span>{goalPct}%</span>
                    </div>
                  </div>

                  {/* Real Last 7 Days Consistency Dots */}
                  <div className="grid grid-cols-7 gap-1 pt-0.5">
                    {last7Days.map((d) => {
                      const active = d.count > 0 || (d.isToday && solvedToday > 0);
                      return (
                        <div
                          key={d.dateKey}
                          title={`${d.dateKey}: ${d.count} unique accepted ${
                            d.count === 1 ? "problem" : "problems"
                          }`}
                          className="flex flex-col items-center gap-1"
                        >
                          <span
                            className={`w-4 h-4 rounded-full flex items-center justify-center text-[9px] font-mono ${
                              active
                                ? "bg-[#10b981]/20 text-[#34d399] border border-[#10b981]/35"
                                : d.isToday
                                  ? "bg-white/[0.05] text-[#a1a1aa] border border-white/[0.14]"
                                  : "bg-white/[0.04] text-[#52525b]"
                            }`}
                          >
                            {d.label}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </div>
              </motion.div>
            )}
          </div>

          {/* Account Card (Skeleton until hydrated — zero monodot_demo flash) */}
          <div className="w-full h-[46px] pl-[7px] pr-2 rounded-xl bg-[#0e0e11] border border-white/[0.075] hover:border-white/[0.16] flex items-center justify-between gap-2 overflow-hidden whitespace-nowrap transition-colors">
            {!hydrated ? (
              <div className="flex items-center gap-2.5 flex-1 animate-pulse">
                <div className="w-7 h-7 rounded-full bg-white/[0.07] shrink-0" />
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="h-3 w-24 rounded bg-white/[0.07]" />
                  <div className="h-2.5 w-16 rounded bg-white/[0.05]" />
                </div>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                className="flex items-center justify-between gap-2 flex-1 min-w-0"
              >
                <a
                  href={`https://codeforces.com/profile/${encodeURIComponent(
                    profile.handle
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  title={`Open ${profile.handle} on Codeforces ↗`}
                  className="flex items-center gap-2.5 min-w-0 flex-1"
                >
                  <div className="relative w-7 h-7 rounded-full bg-[#18181c] border border-white/[0.1] flex items-center justify-center shrink-0 font-mono text-[10.5px] text-[#fafafa]">
                    {profile.handle.slice(0, 2).toUpperCase()}
                    <span className="absolute -bottom-0.5 -right-0.5 w-2.5 h-2.5 rounded-full bg-[#10b981] ring-2 ring-[#0e0e11]" />
                  </div>
                  <div
                    className={`min-w-0 transition-opacity duration-[180ms] ${
                      effectiveCollapsed ? "opacity-0" : "opacity-100"
                    }`}
                  >
                    <div className="font-mono text-[12px] text-[#fafafa] font-medium truncate">
                      {profile.handle}
                    </div>
                    <div className="text-[11px] text-[#71717a] truncate tabular-nums">
                      {profile.rating} · {profile.rank}
                    </div>
                  </div>
                </a>

                {!effectiveCollapsed && (
                  <button
                    type="button"
                    onClick={syncCodeforcesNow}
                    disabled={isSyncing}
                    title="Refresh Codeforces data"
                    aria-label="Refresh Codeforces data"
                    className="w-7 h-7 rounded-lg text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.07] flex items-center justify-center transition-colors cursor-pointer disabled:opacity-50 shrink-0"
                  >
                    <RefreshCw
                      className={`w-3.5 h-3.5 ${
                        isSyncing ? "animate-spin text-[#fafafa]" : ""
                      }`}
                    />
                  </button>
                )}
              </motion.div>
            )}
          </div>
        </div>
      </aside>

      {/* Drag-to-Resize Handle (max 25% viewport width; double-click to reset) */}
      <div
        role="separator"
        aria-orientation="vertical"
        aria-label="Resize sidebar"
        tabIndex={0}
        title="Drag to resize sidebar (double-click to reset)"
        onPointerDown={handleResizePointerDown}
        onDoubleClick={handleResizeDoubleClick}
        onKeyDown={(e) => {
          const maxW = getMaxSidebarWidth();
          if (e.key === "ArrowRight") {
            e.preventDefault();
            setCollapsed(false);
            setSidebarWidth((w) => Math.min(maxW, w + 16));
          } else if (e.key === "ArrowLeft") {
            e.preventDefault();
            setSidebarWidth((w) => Math.max(MIN_SIDEBAR_WIDTH, w - 16));
          }
        }}
        className="group relative w-2 shrink-0 flex items-center justify-center cursor-col-resize select-none focus:outline-none"
      >
        <span
          className={`w-[2px] rounded-full transition-all duration-150 ${
            isResizing
              ? "h-24 bg-white/45"
              : "h-10 bg-white/0 group-hover:bg-white/25 group-focus-visible:bg-white/40"
          }`}
        />
      </div>

      {/* Main Floating Inner Dark Stage */}
      <div className="flex-1 min-w-0 rounded-[18px] stage-surface flex flex-col h-full overflow-hidden">
        {adminConfig.announcementEnabled && adminConfig.announcementText.trim() && (
          <div
            className={`shrink-0 px-4 py-2 text-[12px] border-b flex items-center justify-center text-center ${
              adminConfig.announcementTone === "warning"
                ? "bg-amber-500/10 border-amber-500/25 text-amber-200"
                : adminConfig.announcementTone === "success"
                  ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-200"
                  : "bg-sky-500/10 border-sky-500/25 text-sky-200"
            }`}
          >
            {adminConfig.announcementText}
          </div>
        )}
        {(topBarLeft || topBarRight) && (
          <header className="h-[54px] shrink-0 px-6 border-b border-white/[0.065] flex items-center justify-between gap-4 bg-[#09090b]/85 backdrop-blur-xl">
            <div className="flex items-center gap-3 min-w-0">{topBarLeft}</div>
            <div className="flex items-center gap-2.5 shrink-0">
              {topBarRight}
            </div>
          </header>
        )}

        <motion.div
          key={pathname}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
          className="flex-1 flex flex-col min-h-0"
        >
          {children}
        </motion.div>
      </div>
    </div>
  );
}
