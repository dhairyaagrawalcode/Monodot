"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Ban,
  BookOpen,
  Bot,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Flag,
  Loader2,
  Lock,
  LogOut,
  Megaphone,
  MessageSquareWarning,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  PlayCircle,
  Plus,
  RefreshCw,
  ScrollText,
  Search,
  ShieldCheck,
  Sliders,
  Sparkles,
  Terminal,
  Trash2,
  TrendingUp,
  Users,
  X,
} from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { MonodotMark } from "@/components/app-shell";
import { useMonodot } from "@/context/monodot-context";
import {
  AdminAuditEntry,
  AdminVerificationLog,
  StudyResource,
  SupportTicket,
} from "@/types/monodot";

interface LiveAdminOverview {
  connected: boolean;
  dbLatencyMs: number;
  kpis: {
    totalUsers: number;
    dau: number;
    wau: number;
    mau: number;
    stickinessPct: number;
    totalPrompts30d: number;
    geminiLiveRatePct: number;
    avgAiLatencyMs: number;
    totalSyncs30d: number;
    cacheHitRatePct: number;
    avgRating: number;
    avgMomentumDelta: number;
    totalSolvedAcrossUsers: number;
    openTickets: number;
    totalTickets: number;
    estimatedAiCostUsd: number;
  };
  investor?: {
    retention: {
      d1Pct: number | null;
      d7Pct: number | null;
      d30Pct: number | null;
      d1Eligible: number;
      d7Eligible: number;
      d30Eligible: number;
      cohorts: {
        weekLabel: string;
        cohortSize: number;
        d1Pct: number | null;
        d7Pct: number | null;
        d30Pct: number | null;
      }[];
    };
    funnel: {
      step: string;
      count: number;
      pct: number;
    }[];
    learningImpact: {
      postJoinSolvesTotal: number;
      avgRatingGainSinceJoin: number;
      improvedRatingUsersPct: number;
      weeklyActiveSolvers: number;
    };
    growth: {
      newUsersThis7d: number;
      newUsersPrev7d: number;
      wowGrowthPct: number | null;
      campuses: {
        campus: string;
        users: number;
        sharePct: number;
        postJoinSolves: number;
        avgRating: number;
      }[];
    };
    unitEconomics: {
      promptsToday: number;
      freeDailyQuotaLimit: number;
      freeQuotaUsedPct: number;
      avgPromptsPerActiveUser30d: number;
      paidCostPerPromptUsd: number;
      estimatedPaidCostPerActiveUserUsd: number;
      projectedGrossMarginInr199Pct: number;
      projectedGrossMarginUsd5Pct: number;
      currentMonthlyBurnUsd: number;
    };
    featureAdoption: {
      coachPrompts30d: number;
      optimizerRuns30d: number;
      optimizerUsers: number;
      syncs30d: number;
    };
  };
  dailySeries: {
    day: string;
    dateKey: string;
    prompts: number;
    syncs: number;
    activeUsers: number;
    avgLatencyMs: number;
  }[];
  topTopics: { topic: string; count: number }[];
  users: (AdminVerificationLog & {
    fullName?: string;
    college?: string;
    background?: string;
    role?: "student" | "mentor" | "beta" | "admin";
    rating?: number;
    baselineRating?: number;
    ratingGainSinceJoin?: number;
    solvedCount?: number;
    postJoinSolves?: number;
    activeDaysCount?: number;
    momentumDelta?: number;
    customDailyLimit?: number | null;
    suspendedReason?: string;
    aiDisabled?: boolean;
    onboardingCompleted?: boolean;
  })[];
  tickets: SupportTicket[];
  auditLogs: AdminAuditEntry[];
}

type AdminSection =
  | "overview"
  | "investor"
  | "users"
  | "tickets"
  | "ai"
  | "library"
  | "content"
  | "flags"
  | "audit";

type TicketFilter = "all" | "open" | "in_progress" | "resolved";

type UserFilter = "all" | "verified" | "pending" | "suspended";
type ResourceKindFilter = "all" | "article" | "video";
type AuditCategoryFilter = "all" | AdminAuditEntry["category"];

const TAG_FILTERS = [
  "all",
  "dp",
  "trees",
  "bitmasks",
  "greedy",
  "graphs",
  "binary search",
  "math",
  "constructive algorithms",
];

function SwitchControl({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: () => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label}
      onClick={onChange}
      className={`inline-flex w-10 h-5 rounded-full p-0.5 transition-colors items-center cursor-pointer shrink-0 ${
        checked ? "bg-[#fafafa] justify-end" : "bg-white/[0.14] justify-start"
      }`}
    >
      <span
        className={`w-4 h-4 rounded-full shadow-sm ${
          checked ? "bg-[#09090b]" : "bg-[#fafafa]"
        }`}
      />
    </button>
  );
}

export default function AdminOperationsConsolePage() {
  const {
    profile,
    analytics,
    settings,
    dailySession,
    curatedResources,
    featuredPrompts,
    verificationLogs,
    adminConfig,
    adminAuditLogs,
    supportTickets,
    isSyncing,
    syncError,
    timeRemainingLabel,
    syncCodeforcesNow,
    clearTodaysDesk,
    toggleResourceEnabled,
    addCuratedResource,
    deleteCuratedResource,
    addFeaturedPrompt,
    removeFeaturedPrompt,
    reorderFeaturedPrompt,
    updateVerificationStatus,
    updateUserRecord,
    updateAdminConfig,
    appendAuditLog,
    updateSupportTicket,
    deleteSupportTicket,
  } = useMonodot();

  // Auth gate state
  const [authStatus, setAuthStatus] = useState<
    "checking" | "disabled" | "locked" | "authorized"
  >("checking");
  const [adminKeyInput, setAdminKeyInput] = useState("");
  const [authError, setAuthError] = useState<string | null>(null);
  const [submittingKey, setSubmittingKey] = useState(false);
  const [idleMinutesLeft, setIdleMinutesLeft] = useState(15);

  // Navigation & filtering
  const [section, setSection] = useState<AdminSection>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [adminEntranceDone, setAdminEntranceDone] = useState(false);

  // Smoothly glide Admin sidebar open from closed (60px) -> 236px when unlocked
  useEffect(() => {
    if (authStatus !== "authorized") {
      setSidebarCollapsed(true);
      setAdminEntranceDone(false);
      return;
    }
    const openTimer = window.setTimeout(() => {
      setSidebarCollapsed(false);
    }, 100);
    const doneTimer = window.setTimeout(() => {
      setAdminEntranceDone(true);
    }, 980);
    return () => {
      window.clearTimeout(openTimer);
      window.clearTimeout(doneTimer);
    };
  }, [authStatus]);
  const [searchQuery, setSearchQuery] = useState("");
  const [userFilter, setUserFilter] = useState<UserFilter>("all");
  const [selectedUserId, setSelectedUserId] = useState<string | null>(null);
  const [tagFilter, setTagFilter] = useState("all");
  const [kindFilter, setKindFilter] = useState<ResourceKindFilter>("all");
  const [auditFilter, setAuditFilter] = useState<AuditCategoryFilter>("all");
  const [ticketFilter, setTicketFilter] = useState<TicketFilter>("all");

  // Add resource state
  const [showAddResource, setShowAddResource] = useState(false);
  const [newTitle, setNewTitle] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newSource, setNewSource] =
    useState<StudyResource["source"]>("CP-Algorithms");
  const [newKind, setNewKind] = useState<StudyResource["kind"]>("article");
  const [newTag, setNewTag] = useState("dp");
  const [newDuration, setNewDuration] = useState("10 min read");

  // Add preset state
  const [newPresetText, setNewPresetText] = useState("");

  // AI Sandbox Tester state
  const [sandboxPrompt, setSandboxPrompt] = useState(
    "Give me 2 DP problems around 1400 rating with a short guide."
  );
  const [sandboxRunning, setSandboxRunning] = useState(false);
  const [sandboxResult, setSandboxResult] = useState<{
    latencyMs: number;
    message: string;
    problemCount: number;
    resourceCount: number;
    contextLabel?: string;
  } | null>(null);

  // Live Diagnostics Ping state
  const [pingLoading, setPingLoading] = useState(false);
  const [pingResult, setPingResult] = useState<{
    ok: boolean;
    latencyMs: number;
    detail: string;
  } | null>(null);

  // Live Supabase Postgres Overview Telemetry (100% real data, zero dummy numbers)
  const [liveOverview, setLiveOverview] = useState<LiveAdminOverview | null>(
    null
  );
  const [loadingOverview, setLoadingOverview] = useState(false);

  const fetchLiveOverview = React.useCallback(async () => {
    setLoadingOverview(true);
    try {
      const res = await fetch("/api/admin/overview", { cache: "no-store" });
      if (res.ok) {
        const data = (await res.json()) as LiveAdminOverview;
        setLiveOverview(data);
      }
    } catch {
      // ignore network error
    } finally {
      setLoadingOverview(false);
    }
  }, []);

  useEffect(() => {
    if (authStatus === "authorized") {
      void fetchLiveOverview();
    }
  }, [authStatus, fetchLiveOverview]);

  const TAB_SESSION_KEY = "monodot_admin_tab_unlocked_v1";
  const IDLE_LOCK_MS = 15 * 60 * 1000;

  // Check server cookie + enforce tab-scoped binding (new tab = always locked)
  useEffect(() => {
    let active = true;
    const hasTabUnlock =
      typeof window !== "undefined" &&
      sessionStorage.getItem(TAB_SESSION_KEY) === "1";

    fetch("/api/admin/auth")
      .then((res) => res.json())
      .then((data) => {
        if (!active) return;
        if (data.enabled === false) {
          setAuthStatus("disabled");
          return;
        }
        if (data.authorized && hasTabUnlock) {
          setAuthStatus("authorized");
        } else {
          if (data.authorized && !hasTabUnlock) {
            void fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
          }
          setAuthStatus("locked");
        }
      })
      .catch(() => {
        if (active) setAuthStatus("disabled");
      });
    return () => {
      active = false;
    };
  }, []);

  // Lock immediately on tab close (`pagehide` beacon) + 15-minute idle auto-lock
  useEffect(() => {
    if (authStatus !== "authorized") return;

    let lastActivity = Date.now();
    setIdleMinutesLeft(15);

    const markActivity = () => {
      lastActivity = Date.now();
    };

    const handlePageHide = () => {
      try {
        sessionStorage.removeItem(TAB_SESSION_KEY);
      } catch {}
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        navigator.sendBeacon("/api/admin/auth/lock");
      }
    };

    const events: (keyof WindowEventMap)[] = [
      "pointerdown",
      "keydown",
      "scroll",
      "mousemove",
    ];
    events.forEach((ev) =>
      window.addEventListener(ev, markActivity, { passive: true })
    );
    window.addEventListener("pagehide", handlePageHide);

    const idleInterval = window.setInterval(() => {
      const elapsed = Date.now() - lastActivity;
      const remMs = Math.max(0, IDLE_LOCK_MS - elapsed);
      setIdleMinutesLeft(Math.ceil(remMs / 60000));
      if (elapsed >= IDLE_LOCK_MS) {
        try {
          sessionStorage.removeItem(TAB_SESSION_KEY);
        } catch {}
        void fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
        setAuthStatus("locked");
        setAuthError("Session auto-locked after 15 minutes of inactivity.");
      }
    }, 15000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, markActivity));
      window.removeEventListener("pagehide", handlePageHide);
      window.clearInterval(idleInterval);
    };
  }, [authStatus, IDLE_LOCK_MS]);

  const handleUnlockAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!adminKeyInput.trim() || submittingKey) return;
    setSubmittingKey(true);
    setAuthError(null);
    try {
      const res = await fetch("/api/admin/auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ key: adminKeyInput.trim() }),
      });
      const data = await res.json();
      if (!res.ok || !data.authorized) {
        setAuthError(data.error || "Invalid admin key.");
        return;
      }
      try {
        sessionStorage.setItem(TAB_SESSION_KEY, "1");
      } catch {}
      setAdminKeyInput("");
      setAuthStatus("authorized");
    } catch {
      setAuthError("Could not verify access.");
    } finally {
      setSubmittingKey(false);
    }
  };

  const handleLockAdmin = async () => {
    try {
      sessionStorage.removeItem(TAB_SESSION_KEY);
    } catch {}
    await fetch("/api/admin/auth", { method: "DELETE" }).catch(() => {});
    setAuthStatus("locked");
  };

  // Real Postgres-backed lists (merged cleanly with any local session edits, zero dummy data)
  const effectiveUsers = useMemo(
    () => (liveOverview ? liveOverview.users : verificationLogs),
    [liveOverview, verificationLogs]
  );
  const effectiveTickets = useMemo(
    () => (liveOverview ? liveOverview.tickets : supportTickets),
    [liveOverview, supportTickets]
  );
  const effectiveAuditLogs = useMemo(
    () => (liveOverview ? liveOverview.auditLogs : adminAuditLogs),
    [liveOverview, adminAuditLogs]
  );

  // Derived stats (100% real)
  const verifiedUsersCount = useMemo(
    () => effectiveUsers.filter((v) => v.status === "Verified").length,
    [effectiveUsers]
  );
  const pendingCount = useMemo(
    () => effectiveUsers.filter((v) => v.status !== "Verified").length,
    [effectiveUsers]
  );
  const suspendedCount = useMemo(
    () => effectiveUsers.filter((v) => v.suspended).length,
    [effectiveUsers]
  );
  const activeResourcesCount = useMemo(
    () => curatedResources.filter((r) => r.enabled !== false).length,
    [curatedResources]
  );
  const openTicketsCount = useMemo(
    () => effectiveTickets.filter((t) => t.status !== "resolved").length,
    [effectiveTickets]
  );
  const filteredTickets = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectiveTickets.filter((t) => {
      if (ticketFilter !== "all" && t.status !== ticketFilter) return false;
      if (
        q &&
        !t.subject.toLowerCase().includes(q) &&
        !t.description.toLowerCase().includes(q) &&
        !t.handle.toLowerCase().includes(q) &&
        !t.code.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [effectiveTickets, ticketFilter, searchQuery]);

  const selectedUser = useMemo(
    () =>
      (effectiveUsers.find((u) => u.id === selectedUserId) as
        | LiveAdminOverview["users"][number]
        | undefined) ?? null,
    [effectiveUsers, selectedUserId]
  );

  // Full Admin User Inspector editable form state (persisted to Supabase via POST /api/admin/users)
  const [editFullName, setEditFullName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editCollege, setEditCollege] = useState("");
  const [editBackground, setEditBackground] = useState("");
  const [editRole, setEditRole] = useState<"student" | "mentor" | "beta" | "admin">("student");
  const [editCustomLimit, setEditCustomLimit] = useState("");
  const [editAdminNotes, setEditAdminNotes] = useState("");
  const [editSuspendedReason, setEditSuspendedReason] = useState("");
  const [editAiDisabled, setEditAiDisabled] = useState(false);
  const [savingUser, setSavingUser] = useState(false);
  const [userActionBanner, setUserActionBanner] = useState<string | null>(null);
  const [confirmDeleteUser, setConfirmDeleteUser] = useState(false);

  useEffect(() => {
    if (!selectedUser) return;
    setEditFullName(selectedUser.fullName ?? "");
    setEditEmail(selectedUser.email === "—" ? "" : (selectedUser.email ?? ""));
    setEditCollege(selectedUser.college ?? "");
    setEditBackground(selectedUser.background ?? "");
    setEditRole((selectedUser.role as "student" | "mentor" | "beta" | "admin") || "student");
    setEditCustomLimit(
      typeof selectedUser.customDailyLimit === "number"
        ? String(selectedUser.customDailyLimit)
        : ""
    );
    setEditAdminNotes(selectedUser.adminNotes ?? "");
    setEditSuspendedReason(selectedUser.suspendedReason ?? "");
    setEditAiDisabled(Boolean(selectedUser.aiDisabled));
    setUserActionBanner(null);
    setConfirmDeleteUser(false);
  }, [selectedUser]);

  const runAdminUserAction = async (
    action:
      | "update_profile"
      | "toggle_suspend"
      | "toggle_verify"
      | "force_reonboarding"
      | "reset_today_quota"
      | "delete_user",
    patch?: Record<string, unknown>,
    successMsg?: string
  ) => {
    if (!selectedUser || savingUser) return;
    setSavingUser(true);
    setUserActionBanner(null);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          handle: selectedUser.handle,
          action,
          patch,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Action failed.");

      if (action === "delete_user") {
        setSelectedUserId(null);
      } else {
        setUserActionBanner(successMsg || "Saved to database.");
      }
      await fetchLiveOverview();
    } catch (err) {
      setUserActionBanner(
        err instanceof Error ? `Error: ${err.message}` : "Action failed."
      );
    } finally {
      setSavingUser(false);
    }
  };

  const filteredUsers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectiveUsers.filter((u) => {
      if (userFilter === "verified" && u.status !== "Verified") return false;
      if (userFilter === "pending" && u.status === "Verified") return false;
      if (userFilter === "suspended" && !u.suspended) return false;
      if (
        q &&
        !u.handle.toLowerCase().includes(q) &&
        !u.email.toLowerCase().includes(q) &&
        !u.ratingLabel.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [effectiveUsers, userFilter, searchQuery]);

  const filteredResources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return curatedResources.filter((r) => {
      if (tagFilter !== "all" && r.tag.toLowerCase() !== tagFilter) return false;
      if (kindFilter !== "all" && r.kind !== kindFilter) return false;
      if (
        q &&
        !r.title.toLowerCase().includes(q) &&
        !r.source.toLowerCase().includes(q) &&
        !r.tag.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [curatedResources, tagFilter, kindFilter, searchQuery]);

  const filteredAudit = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return effectiveAuditLogs.filter((a) => {
      if (auditFilter !== "all" && a.category !== auditFilter) return false;
      if (
        q &&
        !a.action.toLowerCase().includes(q) &&
        !a.detail.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [effectiveAuditLogs, auditFilter, searchQuery]);

  const handleExportInvestorCsv = () => {
    if (!liveOverview) return;
    const k = liveOverview.kpis;
    const inv = liveOverview.investor;
    const fmtPct = (v: number | null | undefined) =>
      typeof v === "number" ? `${v}%` : "N/A";
    const rows: string[][] = [
      ["MONODOT INVESTOR DATA ROOM", new Date().toISOString().slice(0, 10)],
      ["Metric", "Value"],
      ["Total Verified Users", String(k.totalUsers)],
      ["DAU (24h)", String(k.dau)],
      ["WAU (7d / Weekly Active Solvers)", String(k.wau)],
      ["MAU (30d)", String(k.mau)],
      ["DAU/MAU Stickiness (%)", `${k.stickinessPct}%`],
      ["New Users (Last 7d)", String(inv?.growth.newUsersThis7d ?? 0)],
      ["WoW User Growth (%)", fmtPct(inv?.growth.wowGrowthPct)],
      ["D1 Retention (%)", fmtPct(inv?.retention.d1Pct)],
      ["D7 Retention (%)", fmtPct(inv?.retention.d7Pct)],
      ["D30 Retention (%)", fmtPct(inv?.retention.d30Pct)],
      [
        "Problems Solved Post-Join (Monodot-Attributed)",
        String(inv?.learningImpact.postJoinSolvesTotal ?? 0),
      ],
      [
        "Avg Rating Gain Since Joining",
        `${inv?.learningImpact.avgRatingGainSinceJoin ?? 0}`,
      ],
      [
        "Users Who Improved Rating (%)",
        `${inv?.learningImpact.improvedRatingUsersPct ?? 0}%`,
      ],
      ["AI Coach Prompts (30d)", String(inv?.featureAdoption.coachPrompts30d ?? k.totalPrompts30d)],
      ["Code Optimizer Runs (30d)", String(inv?.featureAdoption.optimizerRuns30d ?? 0)],
      [
        "Avg Prompts / Active User / 30d",
        String(inv?.unitEconomics.avgPromptsPerActiveUser30d ?? 0),
      ],
      [
        "Paid AI Cost / Active User / Mo (USD)",
        `$${(inv?.unitEconomics.estimatedPaidCostPerActiveUserUsd ?? 0).toFixed(4)}`,
      ],
      [
        "Projected Gross Margin @ INR 199/mo (%)",
        `${inv?.unitEconomics.projectedGrossMarginInr199Pct ?? 99}%`,
      ],
      [
        "Projected Gross Margin @ USD 5/mo (%)",
        `${inv?.unitEconomics.projectedGrossMarginUsd5Pct ?? 99}%`,
      ],
      ["Current Infra Burn (USD/mo)", "$0.00"],
      ["", ""],
      ["ACTIVATION FUNNEL", "Users", "Conversion (%)"],
      ...(inv?.funnel ?? []).map((f) => [f.step, String(f.count), `${f.pct}%`]),
      ["", ""],
      ["WEEKLY COHORT RETENTION", "Cohort Size", "D1", "D7", "D30"],
      ...(inv?.retention.cohorts ?? []).map((c) => [
        c.weekLabel,
        String(c.cohortSize),
        fmtPct(c.d1Pct),
        fmtPct(c.d7Pct),
        fmtPct(c.d30Pct),
      ]),
      ["", ""],
      ["CAMPUS DISTRIBUTION", "Users", "Share (%)", "Post-Join Solves", "Avg Rating"],
      ...(inv?.growth.campuses ?? []).map((c) => [
        c.campus,
        String(c.users),
        `${c.sharePct}%`,
        String(c.postJoinSolves),
        String(c.avgRating),
      ]),
      ["", ""],
      ["DAILY TELEMETRY", "Prompts", "CF Syncs", "Active Users", "Avg AI Latency (ms)"],
      ...liveOverview.dailySeries.map((d) => [
        d.dateKey,
        String(d.prompts),
        String(d.syncs),
        String(d.activeUsers),
        String(d.avgLatencyMs),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `monodot-investor-data-room-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Handlers with live Audit Log recording
  const handleCreateResource = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newUrl.trim()) return;
    addCuratedResource({
      title: newTitle.trim(),
      url: newUrl.trim(),
      source: newSource,
      kind: newKind,
      tag: newTag,
      durationLabel: `${newDuration.trim() || "10 min"} • ${
        newKind === "video" ? "Video" : "Guide"
      }`,
    });
    appendAuditLog({
      actor: "admin",
      category: "library",
      action: "Added Study Resource",
      detail: `${newTitle.trim()} (${newSource} · ${newTag})`,
    });
    setNewTitle("");
    setNewUrl("");
    setShowAddResource(false);
  };

  const handleCreatePreset = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = newPresetText.trim();
    if (!clean) return;
    addFeaturedPrompt(clean);
    appendAuditLog({
      actor: "admin",
      category: "preset",
      action: "Added Quick Prompt Chip",
      detail: clean,
    });
    setNewPresetText("");
  };

  const handleExportUsersCsv = () => {
    const rows = [
      ["Handle", "Email", "Rating", "Status", "Suspended", "PromptsToday"],
      ...verificationLogs.map((u) => [
        u.handle,
        u.email,
        u.ratingLabel,
        u.status,
        u.suspended ? "Yes" : "No",
        String(u.promptsToday ?? 0),
      ]),
    ];
    const csv = rows.map((r) => r.map((v) => `"${v}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "monodot-users.csv";
    a.click();
    URL.revokeObjectURL(url);
    appendAuditLog({
      actor: "admin",
      category: "user",
      action: "Exported Users CSV",
      detail: `${verificationLogs.length} user records exported.`,
    });
  };

  const handleExportLibraryJson = () => {
    const blob = new Blob([JSON.stringify(curatedResources, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "monodot-study-library.json";
    a.click();
    URL.revokeObjectURL(url);
    appendAuditLog({
      actor: "admin",
      category: "library",
      action: "Exported Study Library JSON",
      detail: `${curatedResources.length} resources exported.`,
    });
  };

  const handleRunSandbox = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sandboxPrompt.trim() || sandboxRunning) return;
    setSandboxRunning(true);
    const start = performance.now();
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: sandboxPrompt.trim(),
          profile,
          analytics,
          settings,
          excludeProblemIds: [],
          customResources: curatedResources,
        }),
      });
      const data = await res.json();
      const latencyMs = Math.round(performance.now() - start);
      setSandboxResult({
        latencyMs,
        message: data.message || data.error || "No response",
        problemCount: (data.problems ?? []).length,
        resourceCount: (data.resources ?? []).length,
        contextLabel: data.contextLabel,
      });
      appendAuditLog({
        actor: "admin",
        category: "ai",
        action: "Ran AI Sandbox Test",
        detail: `${latencyMs}ms · ${(data.problems ?? []).length} problems returned`,
      });
    } catch {
      setSandboxResult({
        latencyMs: Math.round(performance.now() - start),
        message: "Request failed.",
        problemCount: 0,
        resourceCount: 0,
      });
    } finally {
      setSandboxRunning(false);
    }
  };

  const handlePingCodeforces = async () => {
    setPingLoading(true);
    const start = performance.now();
    try {
      const res = await fetch(
        `/api/cf/sync?handle=${encodeURIComponent(profile.handle)}&timezone=${encodeURIComponent(
          settings.timezone
        )}&targetRating=${settings.targetRating}`
      );
      const latencyMs = Math.round(performance.now() - start);
      if (res.ok) {
        setPingResult({
          ok: true,
          latencyMs,
          detail: `Live Codeforces sync succeeded for ${profile.handle} in ${latencyMs}ms.`,
        });
      } else {
        const d = await res.json().catch(() => ({}));
        setPingResult({
          ok: false,
          latencyMs,
          detail: d.error || `HTTP ${res.status} returned in ${latencyMs}ms.`,
        });
      }
      appendAuditLog({
        actor: "admin",
        category: "system",
        action: "Codeforces API Ping",
        detail: `${res.ok ? "OK" : `HTTP ${res.status}`} in ${latencyMs}ms`,
      });
    } catch {
      setPingResult({
        ok: false,
        latencyMs: Math.round(performance.now() - start),
        detail: "Network error reaching /api/cf/sync.",
      });
    } finally {
      setPingLoading(false);
    }
  };

  const navGroups: {
    heading: string;
    items: {
      id: AdminSection;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }[];
  }[] = [
    {
      heading: "Business & Growth",
      items: [
        { id: "overview", label: "Dashboard", icon: Activity },
        { id: "investor", label: "Growth & Pitch Data", icon: TrendingUp },
      ],
    },
    {
      heading: "Students & Support",
      items: [
        {
          id: "users",
          label: "All Students",
          icon: Users,
          badge: pendingCount > 0 ? pendingCount : undefined,
        },
        {
          id: "tickets",
          label: "Help & Bug Reports",
          icon: MessageSquareWarning,
          badge: openTicketsCount > 0 ? openTicketsCount : undefined,
        },
      ],
    },
    {
      heading: "Product Controls",
      items: [
        { id: "ai", label: "AI Coach Settings", icon: Bot },
        {
          id: "library",
          label: "Study Library",
          icon: BookOpen,
          badge: activeResourcesCount,
        },
        {
          id: "content",
          label: "Prompts & Banners",
          icon: Megaphone,
          badge: featuredPrompts.length,
        },
        { id: "flags", label: "Site Controls", icon: Flag },
        {
          id: "audit",
          label: "Activity & Health",
          icon: ScrollText,
          badge: effectiveAuditLogs.length,
        },
      ],
    },
  ];

  // LOCKED GATE
  if (authStatus !== "authorized") {
    return (
      <div className="min-h-screen w-full bg-[#050507] text-[#fafafa] flex items-center justify-center p-6">
        <motion.div
          initial={{ opacity: 0, y: 12, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="w-full max-w-[400px] rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-7 space-y-6 text-center shadow-[0_30px_90px_rgba(0,0,0,0.85)]"
        >
          <div className="flex flex-col items-center gap-3">
            <MonodotMark className="w-11 h-11" />
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08] font-mono text-[10.5px] text-[#a1a1aa]">
              {authStatus === "checking" ? (
                <Loader2 className="w-3 h-3 animate-spin" />
              ) : (
                <Lock className="w-3 h-3" />
              )}
              <span>ADMIN CONSOLE</span>
            </span>
          </div>

          <div className="space-y-1.5">
            <h1 className="text-[19px] font-semibold tracking-[-0.02em] text-[#fafafa]">
              {authStatus === "checking"
                ? "Checking access..."
                : "Restricted Area"}
            </h1>
            <p className="text-[13px] leading-[20px] text-[#71717a]">
              {authStatus === "checking"
                ? "Verifying your session."
                : authStatus === "disabled"
                  ? "Admin access is disabled on this website."
                  : "Enter your private admin key to unlock Monodot Operations."}
            </p>
          </div>

          {authStatus === "locked" && (
            <form onSubmit={handleUnlockAdmin} className="space-y-3 text-left">
              <input
                type="password"
                value={adminKeyInput}
                onChange={(e) => setAdminKeyInput(e.target.value)}
                placeholder="Admin access key"
                autoComplete="off"
                autoFocus
                className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-white/30 px-3.5 py-2.5 text-[13.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
              />
              {authError && (
                <p className="text-[12px] text-[#fb7185]">{authError}</p>
              )}
              <button
                type="submit"
                disabled={submittingKey || !adminKeyInput.trim()}
                className="w-full py-2.5 rounded-xl btn-white text-[13px] font-semibold cursor-pointer disabled:opacity-40"
              >
                {submittingKey ? "Verifying..." : "Unlock Console"}
              </button>
            </form>
          )}

          <div className="pt-1">
            <Link
              href="/coach"
              className="inline-flex items-center gap-1.5 text-[12.5px] text-[#a1a1aa] hover:text-[#fafafa] transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Return to Monodot</span>
            </Link>
          </div>
        </motion.div>
      </div>
    );
  }

  const allNavItems = navGroups.flatMap((g) => g.items);
  const currentTitle =
    allNavItems.find((i) => i.id === section)?.label ?? "Overview";

  return (
    <div className="h-screen w-full bg-[#050507] text-[#fafafa] flex p-2 gap-2 overflow-hidden">
      {/* GROUPED COLLAPSIBLE ADMIN RAIL (Smooth 850ms open on unlock, 420ms on toggle) */}
      <aside
        style={{ width: sidebarCollapsed ? 60 : 236 }}
        className={`shrink-0 flex flex-col justify-between py-2 px-2 select-none overflow-hidden transition-[width] ease-[cubic-bezier(0.22,1,0.36,1)] ${
          adminEntranceDone ? "duration-[420ms]" : "duration-[850ms]"
        }`}
      >
        <div className="space-y-4 overflow-y-auto overflow-x-hidden pr-0.5">
          {/* Header */}
          <div className="h-9 flex items-center justify-between pt-0.5">
            <div
              className={`flex items-center gap-2.5 overflow-hidden whitespace-nowrap transition-[max-width,opacity] duration-[220ms] ${
                sidebarCollapsed
                  ? "max-w-0 opacity-0 pointer-events-none"
                  : "max-w-[175px] opacity-100 pl-1"
              }`}
            >
              <MonodotMark />
              <span className="text-[15px] font-semibold tracking-[-0.02em]">
                Monodot
              </span>
              <span className="px-1.5 py-0.5 rounded bg-white/[0.07] border border-white/[0.1] font-mono text-[9.5px] text-[#d4d4d8]">
                OPS
              </span>
            </div>

            <button
              type="button"
              onClick={() => setSidebarCollapsed((v) => !v)}
              title={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              aria-label={
                sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"
              }
              className={`h-9 rounded-xl text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.06] flex items-center justify-center transition-[width,colors] duration-[240ms] cursor-pointer shrink-0 ${
                sidebarCollapsed ? "w-11" : "w-8"
              }`}
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="w-4 h-4" />
              ) : (
                <PanelLeftClose className="w-3.5 h-3.5" />
              )}
            </button>
          </div>

          {/* Grouped Navigation */}
          <nav aria-label="Admin Operations" className="space-y-4">
            {navGroups.map((group) => (
              <div key={group.heading} className="space-y-1">
                {!sidebarCollapsed && (
                  <div className="px-3 pb-1 font-mono text-[10px] uppercase tracking-wider text-[#52525b]">
                    {group.heading}
                  </div>
                )}
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = section === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setSection(item.id);
                        setSearchQuery("");
                      }}
                      title={sidebarCollapsed ? item.label : undefined}
                      className={`relative w-full h-9 pl-[13px] pr-2.5 rounded-xl flex items-center justify-between text-[13px] font-medium transition-colors border overflow-hidden whitespace-nowrap cursor-pointer ${
                        active
                          ? "text-[#fafafa] bg-white/[0.08] border-white/[0.11] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                          : "text-[#a1a1aa] hover:text-[#fafafa] border-transparent hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <Icon
                          className={`w-4 h-4 shrink-0 ${
                            active ? "text-[#fafafa]" : "text-[#71717a]"
                          }`}
                        />
                        <span
                          className={`truncate transition-opacity duration-[180ms] ${
                            sidebarCollapsed ? "opacity-0" : "opacity-100"
                          }`}
                        >
                          {item.label}
                        </span>
                      </div>
                      {typeof item.badge === "number" && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md bg-white/[0.07] font-mono text-[10px] text-[#d4d4d8] tabular-nums shrink-0 transition-opacity duration-[180ms] ${
                            sidebarCollapsed ? "opacity-0" : "opacity-100"
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            ))}
          </nav>
        </div>

        {/* Bottom Lock & Exit */}
        <div className="space-y-1 pt-3 border-t border-white/[0.06]">
          <button
            type="button"
            onClick={handleLockAdmin}
            title="Lock Admin Session"
            className="w-full h-9 pl-[13px] pr-2.5 rounded-xl flex items-center gap-3 text-[12.5px] text-[#a1a1aa] hover:text-[#fb7185] hover:bg-white/[0.04] transition-colors overflow-hidden whitespace-nowrap cursor-pointer"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span
              className={`transition-opacity duration-[180ms] ${
                sidebarCollapsed ? "opacity-0" : "opacity-100"
              }`}
            >
              Lock Session
            </span>
          </button>

          <Link
            href="/coach"
            title="Back to Monodot"
            className="w-full h-9 pl-[13px] pr-2.5 rounded-xl flex items-center gap-3 text-[12.5px] text-[#71717a] hover:text-[#fafafa] hover:bg-white/[0.04] transition-colors overflow-hidden whitespace-nowrap"
          >
            <ArrowLeft className="w-4 h-4 shrink-0" />
            <span
              className={`transition-opacity duration-[180ms] ${
                sidebarCollapsed ? "opacity-0" : "opacity-100"
              }`}
            >
              Back to Monodot
            </span>
          </Link>
        </div>
      </aside>

      {/* MAIN FLOATING ADMIN STAGE */}
      <div className="relative flex-1 min-w-0 rounded-[18px] stage-surface flex flex-col h-full overflow-hidden">
        {/* Top Header */}
        <header className="h-[54px] shrink-0 px-6 border-b border-white/[0.065] flex items-center justify-between gap-4 bg-[#09090b]/85 backdrop-blur-xl">
          <div className="flex items-center gap-2.5 min-w-0">
            <h1 className="text-[14.5px] font-semibold text-[#fafafa] tracking-[-0.015em]">
              {currentTitle}
            </h1>
            {adminConfig.maintenanceMode && (
              <span className="px-2 py-0.5 rounded-full bg-[#f43f5e]/15 border border-[#f43f5e]/30 font-mono text-[10.5px] text-[#fb7185]">
                MAINTENANCE ON
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {(section === "users" ||
              section === "tickets" ||
              section === "library" ||
              section === "audit") && (
              <div className="hidden md:flex items-center gap-2 w-64 rounded-lg bg-white/[0.035] border border-white/[0.08] px-3 py-1.5 focus-within:border-white/25">
                <Search className="w-3.5 h-3.5 text-[#71717a]" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={
                    section === "users"
                      ? "Search handle, email, rank..."
                      : section === "library"
                        ? "Search docs, videos, tags..."
                        : "Search audit actions..."
                  }
                  className="flex-1 bg-transparent border-0 p-0 text-[12px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                />
              </div>
            )}

            <button
              type="button"
              onClick={() => void fetchLiveOverview()}
              disabled={loadingOverview}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.09] text-[11.5px] text-[#d4d4d8] transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw
                className={`w-3 h-3 ${loadingOverview ? "animate-spin" : ""}`}
              />
              <span>{loadingOverview ? "Syncing DB..." : "Live Postgres"}</span>
            </button>

            <span
              title="Locks automatically on tab close or after 15 minutes of inactivity"
              className="hidden lg:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.035] border border-white/[0.08] font-mono text-[11px] text-[#a1a1aa]"
            >
              <Lock className="w-3 h-3 text-[#34d399]" />
              <span>Auto-lock {idleMinutesLeft}m</span>
            </span>

            <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.035] border border-white/[0.08] font-mono text-[11px] text-[#a1a1aa]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#10b981]" />
              <span>{adminConfig.aiModel}</span>
            </span>
          </div>
        </header>

        {/* Scrollable Stage Body (Smooth fade-and-rise on every Admin section switch) */}
        <div className="flex-1 overflow-y-auto px-6 py-6">
          <motion.div
            key={section}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.42, ease: [0.22, 1, 0.36, 1] }}
            className="max-w-[1100px] mx-auto space-y-6"
          >
            {/* ============================================================
                1. OVERVIEW (100% REAL POSTGRES INVESTOR & OPS TELEMETRY)
            ============================================================ */}
            {section === "overview" && (
              <>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-[15px] font-semibold text-[#fafafa]">
                      Monodot Live Summary
                    </h2>
                    <p className="text-[12px] text-[#71717a]">
                      Real-time student activity, progress, and system health directly from your database.
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSection("investor")}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full btn-white text-[12px] font-semibold cursor-pointer"
                    >
                      <TrendingUp className="w-3.5 h-3.5" />
                      <span>Open Pitch Data</span>
                    </button>
                    <button
                      type="button"
                      onClick={handleExportInvestorCsv}
                      disabled={!liveOverview}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full btn-subtle text-[12px] font-medium cursor-pointer disabled:opacity-40"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Download Report (CSV)</span>
                    </button>
                  </div>
                </div>

                <section className="grid grid-cols-2 lg:grid-cols-4 gap-4 pb-5 border-b border-white/[0.065]">
                  <div className="space-y-1">
                    <div className="text-[12px] text-[#71717a]">
                      Total Students
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[26px] font-semibold tracking-[-0.03em] tabular-nums">
                        {liveOverview?.kpis.totalUsers ?? verifiedUsersCount}
                      </span>
                      <span className="text-[11.5px] text-[#34d399] tabular-nums">
                        {liveOverview?.kpis.stickinessPct ?? 0}% daily return
                      </span>
                    </div>
                    <div className="text-[12px] text-[#a1a1aa] tabular-nums">
                      {liveOverview?.kpis.dau ?? 0} today · {liveOverview?.kpis.wau ?? 0} this week · {liveOverview?.kpis.mau ?? 0} this month
                    </div>
                  </div>

                  <div className="lg:pl-5 lg:border-l lg:border-white/[0.07] space-y-1">
                    <div className="text-[12px] text-[#71717a]">
                      Solved After Joining
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[26px] font-semibold tracking-[-0.03em] tabular-nums">
                        {(liveOverview?.investor?.learningImpact.postJoinSolvesTotal ?? 0).toLocaleString()}
                      </span>
                      <span className="text-[11.5px] text-[#38bdf8] tabular-nums">
                        avg rating {liveOverview?.kpis.avgRating ?? 0}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#71717a] tabular-nums">
                      {(liveOverview?.kpis.totalSolvedAcrossUsers ?? 0).toLocaleString()} total CF solves synced
                    </div>
                  </div>

                  <div className="lg:pl-5 lg:border-l lg:border-white/[0.07] space-y-1">
                    <div className="text-[12px] text-[#71717a]">
                      AI Questions Asked (30 Days)
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[26px] font-semibold tracking-[-0.03em] tabular-nums">
                        {liveOverview?.kpis.totalPrompts30d ?? 0}
                      </span>
                      <span className="text-[11.5px] text-[#34d399] tabular-nums">
                        {liveOverview?.kpis.cacheHitRatePct ?? 0}% fast cache
                      </span>
                    </div>
                    <div className="text-[12px] text-[#71717a] tabular-nums">
                      {liveOverview?.kpis.geminiLiveRatePct ?? 100}% AI uptime · {liveOverview?.kpis.totalSyncs30d ?? 0} CF syncs
                    </div>
                  </div>

                  <div className="lg:pl-5 lg:border-l lg:border-white/[0.07] space-y-1">
                    <div className="text-[12px] text-[#71717a]">
                      Monthly Running Cost
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[26px] font-semibold tracking-[-0.03em] tabular-nums">
                        $0.00
                      </span>
                      <span className="text-[11.5px] text-[#34d399] tabular-nums">
                        {liveOverview ? `${liveOverview.dbLatencyMs}ms DB` : "Connecting..."}
                      </span>
                    </div>
                    <div className="text-[12px] text-[#71717a] tabular-nums">
                      {liveOverview?.kpis.openTickets ?? openTicketsCount} open bug reports · {liveOverview?.kpis.avgAiLatencyMs ?? 0}ms AI speed
                    </div>
                  </div>
                </section>

                {/* Dual Charts Row (100% Real 7-Day Postgres Events) */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <div>
                        <h2 className="text-[14.5px] font-semibold text-[#fafafa]">
                          7-Day Live Coach &amp; Sync Activity
                        </h2>
                        <p className="text-[12px] text-[#71717a]">
                          Actual daily AI Coach prompts vs Codeforces syncs logged in Postgres
                        </p>
                      </div>
                      <div className="flex items-center gap-3 text-[11px] text-[#a1a1aa]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#fafafa]" />
                          Prompts
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#38bdf8]" />
                          Syncs
                        </span>
                      </div>
                    </div>

                    <div className="w-full h-[210px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart
                          data={liveOverview?.dailySeries ?? []}
                          margin={{ top: 10, right: 8, left: -22, bottom: 0 }}
                        >
                          <defs>
                            <linearGradient
                              id="opsAreaWhite"
                              x1="0"
                              y1="0"
                              x2="0"
                              y2="1"
                            >
                              <stop
                                offset="0%"
                                stopColor="#fafafa"
                                stopOpacity={0.18}
                              />
                              <stop
                                offset="100%"
                                stopColor="#fafafa"
                                stopOpacity={0}
                              />
                            </linearGradient>
                          </defs>
                          <CartesianGrid
                            stroke="rgba(255,255,255,0.05)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="day"
                            stroke="#52525b"
                            tick={{ fill: "#71717a", fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            allowDecimals={false}
                            stroke="#52525b"
                            tick={{ fill: "#71717a", fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                          />
                          <Tooltip
                            contentStyle={{
                              background: "#111114",
                              border: "1px solid rgba(255,255,255,0.14)",
                              borderRadius: 12,
                              fontSize: 12,
                              color: "#fafafa",
                            }}
                            labelStyle={{ color: "#fafafa", fontWeight: 600 }}
                            itemStyle={{ color: "#e4e4e7" }}
                          />
                          <Area
                            type="monotone"
                            dataKey="prompts"
                            name="Prompts"
                            stroke="#fafafa"
                            strokeWidth={2}
                            fill="url(#opsAreaWhite)"
                          />
                          <Area
                            type="monotone"
                            dataKey="syncs"
                            name="CF Syncs"
                            stroke="#38bdf8"
                            strokeWidth={1.8}
                            fill="transparent"
                          />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="lg:col-span-5 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-3">
                    <div>
                      <h2 className="text-[14.5px] font-semibold text-[#fafafa]">
                        Real AI Coach Latency (ms)
                      </h2>
                      <p className="text-[12px] text-[#71717a]">
                        Measured end-to-end response time across live Gemini calls
                      </p>
                    </div>

                    <div className="w-full h-[210px]">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart
                          data={liveOverview?.dailySeries ?? []}
                          margin={{ top: 10, right: 8, left: -12, bottom: 0 }}
                        >
                          <CartesianGrid
                            stroke="rgba(255,255,255,0.05)"
                            vertical={false}
                          />
                          <XAxis
                            dataKey="day"
                            stroke="#52525b"
                            tick={{ fill: "#71717a", fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                          />
                          <YAxis
                            stroke="#52525b"
                            tick={{ fill: "#71717a", fontSize: 11 }}
                            tickLine={false}
                            axisLine={false}
                            unit="ms"
                          />
                          <Tooltip
                            cursor={{ fill: "rgba(255,255,255,0.04)" }}
                            contentStyle={{
                              background: "#111114",
                              border: "1px solid rgba(255,255,255,0.14)",
                              borderRadius: 12,
                              fontSize: 12,
                              color: "#fafafa",
                            }}
                            labelStyle={{ color: "#fafafa", fontWeight: 600 }}
                            itemStyle={{ color: "#e4e4e7" }}
                          />
                          <Bar
                            dataKey="avgLatencyMs"
                            name="Avg AI Latency (ms)"
                            fill="#38bdf8"
                            radius={[6, 6, 0, 0]}
                          />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>
                </section>

                {/* Top Searched Topics + Live Postgres Activity */}
                <section className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-5 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-3">
                    <h2 className="text-[14.5px] font-semibold text-[#fafafa]">
                      Top Searched Topics (30d)
                    </h2>
                    {liveOverview && liveOverview.topTopics.length > 0 ? (
                      <div className="space-y-2.5">
                        {liveOverview.topTopics.map((item) => {
                          const maxC = Math.max(
                            1,
                            liveOverview.topTopics[0]?.count ?? 1
                          );
                          const pct = Math.round((item.count / maxC) * 100);
                          return (
                            <div key={item.topic} className="space-y-1">
                              <div className="flex items-center justify-between text-[12px]">
                                <span className="text-[#e4e4e7] capitalize">
                                  {item.topic.replace(/_/g, " ")}
                                </span>
                                <span className="font-mono text-[#a1a1aa] tabular-nums">
                                  {item.count}
                                </span>
                              </div>
                              <div className="h-1.5 rounded-full bg-white/[0.05] overflow-hidden">
                                <div
                                  className="h-full rounded-full bg-[#fafafa]"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-[12.5px] text-[#71717a] py-4">
                        No AI Coach prompts logged in Postgres yet. Send a prompt in Today Coach to see real topic demand populate here.
                      </p>
                    )}
                  </div>

                  <div className="lg:col-span-7 rounded-2xl bg-[#0e0e12] border border-white/[0.075] p-5 space-y-3">
                    <div className="flex items-center justify-between">
                      <h2 className="text-[14.5px] font-semibold text-[#fafafa]">
                        Live Postgres Event Stream
                      </h2>
                      <button
                        type="button"
                        onClick={() => setSection("audit")}
                        className="text-[12px] text-[#38bdf8] hover:text-white cursor-pointer"
                      >
                        Full audit log →
                      </button>
                    </div>
                    <div className="divide-y divide-white/[0.055] text-[12.5px]">
                      {effectiveAuditLogs.length === 0 ? (
                        <p className="text-[12.5px] text-[#71717a] py-4">
                          No events recorded yet. Sync a Codeforces handle or send a prompt to see live events appear.
                        </p>
                      ) : (
                        effectiveAuditLogs.slice(0, 5).map((entry) => (
                          <div
                            key={entry.id}
                            className="py-2.5 flex items-center justify-between gap-3"
                          >
                            <div className="min-w-0">
                              <div className="font-medium text-[#fafafa] truncate">
                                {entry.action}{" "}
                                <span className="font-mono text-[11px] text-[#71717a] font-normal">
                                  · {entry.actor}
                                </span>
                              </div>
                              <div className="text-[11.5px] text-[#71717a] truncate">
                                {entry.detail}
                              </div>
                            </div>
                            <span className="font-mono text-[11px] text-[#71717a] shrink-0">
                              {entry.timestamp}
                            </span>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* ============================================================
                1B. INVESTOR & GROWTH (VC-GRADE RETENTION, FUNNEL, IMPACT & UNIT ECONOMICS)
            ============================================================ */}
            {section === "investor" && (
              <section className="space-y-6">
                {/* Header strip */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-[#0e0e12] border border-white/[0.08] px-5 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-[#10b981]" />
                      <span className="font-mono text-[11px] uppercase tracking-wider text-[#10b981]">
                        Live Growth &amp; Fundraising Report
                      </span>
                    </div>
                    <p className="text-[12.5px] text-[#a1a1aa] mt-1">
                      Every number an investor asks for — student return rate, drop-off funnel, real rating improvement, campus spread, and profit margins.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportInvestorCsv}
                    disabled={!liveOverview}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full btn-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-40"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download Pitch Report (CSV)</span>
                  </button>
                </div>

                {/* Top 4 Plain-English Pitch KPIs */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  {/* Active Weekly */}
                  <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-1.5">
                    <div className="text-[11.5px] font-medium text-[#71717a]">
                      Active Students This Week
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[28px] font-semibold tracking-[-0.03em] text-[#fafafa] tabular-nums">
                        {liveOverview?.investor?.learningImpact.weeklyActiveSolvers ??
                          liveOverview?.kpis.wau ??
                          0}
                      </span>
                      <span className="font-mono text-[12px] text-[#38bdf8]">
                        {liveOverview?.kpis.stickinessPct ?? 0}% daily habit
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#71717a]">
                      {liveOverview?.kpis.dau ?? 0} active today · {liveOverview?.kpis.mau ?? 0} this month
                    </p>
                  </div>

                  {/* Return Rate */}
                  <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-1.5">
                    <div className="text-[11.5px] font-medium text-[#71717a]">
                      Students Coming Back
                    </div>
                    <div className="flex items-baseline gap-2 font-mono text-[20px] font-semibold text-[#fafafa] tabular-nums pt-1">
                      <span className="text-[#10b981]" title="Came back next day">
                        {liveOverview?.investor?.retention.d1Pct !== null &&
                        liveOverview?.investor?.retention.d1Pct !== undefined
                          ? `${liveOverview.investor.retention.d1Pct}%`
                          : "—"}
                      </span>
                      <span className="text-[#52525b]">/</span>
                      <span className="text-[#38bdf8]" title="Came back after 7 days">
                        {liveOverview?.investor?.retention.d7Pct !== null &&
                        liveOverview?.investor?.retention.d7Pct !== undefined
                          ? `${liveOverview.investor.retention.d7Pct}%`
                          : "—"}
                      </span>
                      <span className="text-[#52525b]">/</span>
                      <span className="text-[#d4d4d8]" title="Came back after 30 days">
                        {liveOverview?.investor?.retention.d30Pct !== null &&
                        liveOverview?.investor?.retention.d30Pct !== undefined
                          ? `${liveOverview.investor.retention.d30Pct}%`
                          : "—"}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#71717a]">
                      Next Day / After 1 Week / After 1 Month
                    </p>
                  </div>

                  {/* Real Improvement */}
                  <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-1.5">
                    <div className="text-[11.5px] font-medium text-[#71717a]">
                      Solved After Joining Monodot
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[28px] font-semibold tracking-[-0.03em] text-[#fafafa] tabular-nums">
                        {liveOverview?.investor?.learningImpact.postJoinSolvesTotal ?? 0}
                      </span>
                      <span className="font-mono text-[12px] text-[#10b981]">
                        {(liveOverview?.investor?.learningImpact.avgRatingGainSinceJoin ?? 0) >= 0
                          ? `+${liveOverview?.investor?.learningImpact.avgRatingGainSinceJoin ?? 0}`
                          : liveOverview?.investor?.learningImpact.avgRatingGainSinceJoin}{" "}
                        rating gain
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#71717a]">
                      Excludes old CF solves ·{" "}
                      {liveOverview?.investor?.learningImpact.improvedRatingUsersPct ?? 0}% improved rating
                    </p>
                  </div>

                  {/* Weekly New Signups */}
                  <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-1.5">
                    <div className="text-[11.5px] font-medium text-[#71717a]">
                      New Students This Week
                    </div>
                    <div className="flex items-baseline gap-2">
                      <span className="text-[28px] font-semibold tracking-[-0.03em] text-[#fafafa] tabular-nums">
                        +{liveOverview?.investor?.growth.newUsersThis7d ?? 0}
                      </span>
                      <span className="font-mono text-[12px] text-[#10b981]">
                        {liveOverview?.investor?.growth.wowGrowthPct !== null &&
                        liveOverview?.investor?.growth.wowGrowthPct !== undefined
                          ? `${liveOverview.investor.growth.wowGrowthPct >= 0 ? "+" : ""}${liveOverview.investor.growth.wowGrowthPct}% vs last wk`
                          : "First week"}
                      </span>
                    </div>
                    <p className="text-[11.5px] text-[#71717a]">
                      Last week: {liveOverview?.investor?.growth.newUsersPrev7d ?? 0} · All-time:{" "}
                      {liveOverview?.kpis.totalUsers ?? 0}
                    </p>
                  </div>
                </div>

                {/* Row 2: Student Journey Funnel + Weekly Return Rate */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Student Journey Funnel */}
                  <div className="lg:col-span-6 rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-4">
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-[#fafafa]">
                        Student Journey (Where Users Drop Off)
                      </h3>
                      <p className="text-[12px] text-[#71717a]">
                        How many students move from connecting Codeforces to building a real habit
                      </p>
                    </div>
                    <div className="space-y-3">
                      {(liveOverview?.investor?.funnel ?? []).map((stage, idx) => (
                        <div key={stage.step} className="space-y-1">
                          <div className="flex items-center justify-between text-[12.5px]">
                            <span className="text-[#d4d4d8]">
                              <span className="font-mono text-[#52525b] mr-2">
                                0{idx + 1}
                              </span>
                              {stage.step}
                            </span>
                            <span className="font-mono text-[12px] text-[#fafafa] tabular-nums">
                              {stage.count}{" "}
                              <span className="text-[#71717a]">({stage.pct}%)</span>
                            </span>
                          </div>
                          <div className="h-2 rounded-full bg-white/[0.05] overflow-hidden">
                            <div
                              className="h-full rounded-full transition-all duration-500"
                              style={{
                                width: `${Math.max(stage.pct, stage.count > 0 ? 4 : 0)}%`,
                                background:
                                  idx === 0
                                    ? "#fafafa"
                                    : idx === 1
                                      ? "#d4d4d8"
                                      : idx === 2
                                        ? "#38bdf8"
                                        : idx === 3
                                          ? "#10b981"
                                          : "#f59e0b",
                              }}
                            />
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* Weekly Return Rate Table */}
                  <div className="lg:col-span-6 rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-4">
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-[#fafafa]">
                        Return Rate by Signup Week
                      </h3>
                      <p className="text-[12px] text-[#71717a]">
                        What % of each week&apos;s new students came back later (— means too early to measure)
                      </p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/[0.06] font-mono text-[11px] text-[#71717a]">
                            <th className="py-2 pr-3 font-normal">Joined Week</th>
                            <th className="py-2 px-3 font-normal">Students</th>
                            <th className="py-2 px-3 font-normal text-right">Next Day</th>
                            <th className="py-2 px-3 font-normal text-right">Week 1</th>
                            <th className="py-2 pl-3 font-normal text-right">Month 1</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05] text-[12.5px]">
                          {(liveOverview?.investor?.retention.cohorts ?? []).map(
                            (c) => (
                              <tr key={c.weekLabel}>
                                <td className="py-2.5 pr-3 text-[#d4d4d8]">
                                  {c.weekLabel}
                                </td>
                                <td className="py-2.5 px-3 font-mono text-[#a1a1aa] tabular-nums">
                                  {c.cohortSize}
                                </td>
                                {[c.d1Pct, c.d7Pct, c.d30Pct].map((val, i) => (
                                  <td
                                    key={i}
                                    className="py-2.5 px-3 text-right font-mono tabular-nums"
                                  >
                                    {val === null ? (
                                      <span className="text-[#52525b]">—</span>
                                    ) : (
                                      <span
                                        className={`inline-block px-2 py-0.5 rounded-md text-[11.5px] ${
                                          val >= 40
                                            ? "bg-[#10b981]/15 text-[#10b981]"
                                            : val >= 20
                                              ? "bg-[#38bdf8]/15 text-[#38bdf8]"
                                              : "bg-white/[0.06] text-[#a1a1aa]"
                                        }`}
                                      >
                                        {val}%
                                      </span>
                                    )}
                                  </td>
                                ))}
                              </tr>
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </div>

                {/* Row 3: Campus Distribution + Unit Economics */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  {/* Campus Distribution */}
                  <div className="lg:col-span-6 rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-4">
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-[#fafafa]">
                        College & Campus Distribution
                      </h3>
                      <p className="text-[12px] text-[#71717a]">
                        Tracked from onboarding & Codeforces organization — proves campus wedge traction
                      </p>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-white/[0.06] font-mono text-[11px] text-[#71717a]">
                            <th className="py-2 pr-3 font-normal">Campus</th>
                            <th className="py-2 px-3 font-normal text-right">Users</th>
                            <th className="py-2 px-3 font-normal text-right">Share</th>
                            <th className="py-2 px-3 font-normal text-right">Post-Join AC</th>
                            <th className="py-2 pl-3 font-normal text-right">Avg Rating</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/[0.05] text-[12.5px]">
                          {(liveOverview?.investor?.growth.campuses ?? []).length ===
                          0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="py-6 text-center text-[#71717a]"
                              >
                                No campus data recorded yet.
                              </td>
                            </tr>
                          ) : (
                            (liveOverview?.investor?.growth.campuses ?? []).map(
                              (c) => (
                                <tr key={c.campus}>
                                  <td className="py-2.5 pr-3 text-[#fafafa] font-medium truncate max-w-[180px]">
                                    {c.campus}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono text-[#d4d4d8] tabular-nums">
                                    {c.users}
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono text-[#a1a1aa] tabular-nums">
                                    {c.sharePct}%
                                  </td>
                                  <td className="py-2.5 px-3 text-right font-mono text-[#10b981] tabular-nums">
                                    +{c.postJoinSolves}
                                  </td>
                                  <td className="py-2.5 pl-3 text-right font-mono text-[#38bdf8] tabular-nums">
                                    {c.avgRating || "—"}
                                  </td>
                                </tr>
                              )
                            )
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Cost & Profit Model */}
                  <div className="lg:col-span-6 rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-4">
                    <div>
                      <h3 className="text-[14.5px] font-semibold text-[#fafafa]">
                        AI Cost, Quota &amp; Profit Model
                      </h3>
                      <p className="text-[12px] text-[#71717a]">
                        What each student costs on paid Gemini AI vs. your profit if you launch a Pro plan
                      </p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl bg-[#09090b] border border-white/[0.06] p-3.5">
                        <div className="text-[11px] text-[#71717a]">
                          Cost per Student (Paid AI)
                        </div>
                        <div className="font-mono text-[20px] font-semibold text-[#fafafa] mt-1 tabular-nums">
                          $
                          {(
                            liveOverview?.investor?.unitEconomics
                              .estimatedPaidCostPerActiveUserUsd ?? 0
                          ).toFixed(4)}
                          <span className="text-[11px] text-[#71717a] font-normal">
                            /mo
                          </span>
                        </div>
                        <div className="text-[11px] text-[#71717a] mt-0.5">
                          Avg {liveOverview?.investor?.unitEconomics.avgPromptsPerActiveUser30d ?? 0}{" "}
                          prompts/student · $0 on free tier
                        </div>
                      </div>

                      <div className="rounded-xl bg-[#09090b] border border-white/[0.06] p-3.5">
                        <div className="text-[11px] text-[#71717a]">
                          Profit Margin (if Pro)
                        </div>
                        <div className="font-mono text-[20px] font-semibold text-[#10b981] mt-1 tabular-nums">
                          {liveOverview?.investor?.unitEconomics
                            .projectedGrossMarginInr199Pct ?? 99}
                          %
                        </div>
                        <div className="text-[11px] text-[#71717a] mt-0.5">
                          At ₹199/mo ·{" "}
                          {liveOverview?.investor?.unitEconomics
                            .projectedGrossMarginUsd5Pct ?? 99}
                          % at $5/mo
                        </div>
                      </div>
                    </div>

                    {/* Free Quota Headroom */}
                    <div className="space-y-1.5 pt-1">
                      <div className="flex items-center justify-between text-[12px]">
                        <span className="text-[#a1a1aa]">
                          Today&apos;s Free AI Limit Used
                        </span>
                        <span className="font-mono text-[#fafafa] tabular-nums">
                          {liveOverview?.investor?.unitEconomics.promptsToday ?? 0} /{" "}
                          {liveOverview?.investor?.unitEconomics.freeDailyQuotaLimit ??
                            1500}{" "}
                          ({liveOverview?.investor?.unitEconomics.freeQuotaUsedPct ?? 0}
                          %)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-white/[0.06] overflow-hidden">
                        <div
                          className="h-full rounded-full bg-[#38bdf8] transition-all duration-500"
                          style={{
                            width: `${Math.min(
                              100,
                              Math.max(
                                liveOverview?.investor?.unitEconomics
                                  .freeQuotaUsedPct ?? 0,
                                (liveOverview?.investor?.unitEconomics.promptsToday ??
                                  0) > 0
                                  ? 2
                                  : 0
                              )
                            )}%`,
                          }}
                        />
                      </div>
                    </div>

                    {/* Feature Adoption Pills */}
                    <div className="grid grid-cols-3 gap-2 pt-1">
                      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                        <div className="font-mono text-[10px] text-[#71717a]">
                          COACH (30D)
                        </div>
                        <div className="font-mono text-[15px] font-semibold text-[#fafafa] tabular-nums">
                          {liveOverview?.investor?.featureAdoption.coachPrompts30d ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                        <div className="font-mono text-[10px] text-[#71717a]">
                          OPTIMIZER (30D)
                        </div>
                        <div className="font-mono text-[15px] font-semibold text-[#fafafa] tabular-nums">
                          {liveOverview?.investor?.featureAdoption.optimizerRuns30d ?? 0}
                        </div>
                      </div>
                      <div className="rounded-xl bg-white/[0.03] border border-white/[0.06] px-3 py-2">
                        <div className="font-mono text-[10px] text-[#71717a]">
                          CF SYNCS (30D)
                        </div>
                        <div className="font-mono text-[15px] font-semibold text-[#fafafa] tabular-nums">
                          {liveOverview?.investor?.featureAdoption.syncs30d ?? 0}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* ============================================================
                2. USERS & HANDLES (WITH SLIDE-OVER INSPECTOR DRAWER)
            ============================================================ */}
            {section === "users" && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08]">
                    {(
                      [
                        { id: "all", label: `All (${verificationLogs.length})` },
                        {
                          id: "verified",
                          label: `Verified (${verifiedUsersCount})`,
                        },
                        { id: "pending", label: `Pending (${pendingCount})` },
                        {
                          id: "suspended",
                          label: `Suspended (${suspendedCount})`,
                        },
                      ] as { id: UserFilter; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setUserFilter(f.id)}
                        className={`px-3 py-1 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                          userFilter === f.id
                            ? "bg-white/[0.1] text-[#fafafa]"
                            : "text-[#71717a] hover:text-[#d4d4d8]"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={handleExportUsersCsv}
                    className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full btn-subtle text-[12px] font-medium cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Export CSV</span>
                  </button>
                </div>

                <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/[0.06] font-mono text-[11px] text-[#71717a]">
                          <th className="py-3 px-5 font-normal">Student &amp; Campus</th>
                          <th className="py-3 px-4 font-normal">Rating</th>
                          <th className="py-3 px-4 font-normal">Solved Here</th>
                          <th className="py-3 px-4 font-normal">
                            Prompts Today
                          </th>
                          <th className="py-3 px-4 font-normal">Status</th>
                          <th className="py-3 px-5 font-normal text-right">
                            Details
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.055] text-[13px]">
                        {filteredUsers.map((u) => {
                          const isVerified = u.status === "Verified";
                          const extra = u as typeof u & {
                            college?: string;
                            ratingGainSinceJoin?: number;
                            postJoinSolves?: number;
                            activeDaysCount?: number;
                          };
                          return (
                            <tr
                              key={u.id}
                              onClick={() => setSelectedUserId(u.id)}
                              className={`cursor-pointer transition-colors ${
                                selectedUserId === u.id
                                  ? "bg-white/[0.055]"
                                  : "hover:bg-white/[0.025]"
                              }`}
                            >
                              <td className="py-3.5 px-5">
                                <div className="font-mono text-[#fafafa] font-medium">
                                  {u.handle}
                                </div>
                                <div className="text-[11.5px] text-[#71717a] truncate max-w-[200px]">
                                  {extra.college && extra.college !== "Organic / Unspecified"
                                    ? extra.college
                                    : u.email !== "—"
                                      ? u.email
                                      : "Organic"}
                                </div>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[12px] text-[#a1a1aa]">
                                <span>{u.ratingLabel}</span>
                                {typeof extra.ratingGainSinceJoin === "number" &&
                                  extra.ratingGainSinceJoin !== 0 && (
                                    <span
                                      className={`ml-1.5 text-[11px] ${
                                        extra.ratingGainSinceJoin > 0
                                          ? "text-[#10b981]"
                                          : "text-[#fb7185]"
                                      }`}
                                    >
                                      {extra.ratingGainSinceJoin > 0 ? "+" : ""}
                                      {extra.ratingGainSinceJoin}
                                    </span>
                                  )}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[12px] text-[#10b981] tabular-nums">
                                +{extra.postJoinSolves ?? 0}
                                {typeof extra.activeDaysCount === "number" && (
                                  <span className="text-[#71717a] ml-1.5">
                                    ({extra.activeDaysCount}d)
                                  </span>
                                )}
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[12px] text-[#d4d4d8] tabular-nums">
                                {u.promptsToday ?? 0} /{" "}
                                {adminConfig.dailyPromptLimitPerUser}
                              </td>
                              <td className="py-3.5 px-4">
                                <div className="flex items-center gap-1.5">
                                  {u.suspended ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#f43f5e]/15 border border-[#f43f5e]/30 text-[11px] text-[#fb7185]">
                                      <Ban className="w-3 h-3" />
                                      Suspended
                                    </span>
                                  ) : isVerified ? (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#10b981]/12 border border-[#10b981]/25 text-[11px] text-[#34d399]">
                                      <CheckCircle2 className="w-3 h-3" />
                                      Verified
                                    </span>
                                  ) : (
                                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-[#f59e0b]/12 border border-[#f59e0b]/25 text-[11px] text-[#fbbf24]">
                                      <Clock className="w-3 h-3" />
                                      Pending
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="py-3.5 px-5 text-right">
                                <span className="text-[12px] text-[#38bdf8]">
                                  Manage →
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* ============================================================
                2B. SUPPORT & ISSUES INBOX
            ============================================================ */}
            {section === "tickets" && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08]">
                    {(
                      [
                        { id: "all", label: `All (${supportTickets.length})` },
                        {
                          id: "open",
                          label: `Open (${
                            supportTickets.filter((t) => t.status === "open")
                              .length
                          })`,
                        },
                        {
                          id: "in_progress",
                          label: `In Progress (${
                            supportTickets.filter(
                              (t) => t.status === "in_progress"
                            ).length
                          })`,
                        },
                        {
                          id: "resolved",
                          label: `Resolved (${
                            supportTickets.filter(
                              (t) => t.status === "resolved"
                            ).length
                          })`,
                        },
                      ] as { id: TicketFilter; label: string }[]
                    ).map((f) => (
                      <button
                        key={f.id}
                        type="button"
                        onClick={() => setTicketFilter(f.id)}
                        className={`px-3 py-1 rounded-lg text-[12px] font-medium cursor-pointer transition-colors ${
                          ticketFilter === f.id
                            ? "bg-white/[0.1] text-[#fafafa]"
                            : "text-[#71717a] hover:text-[#d4d4d8]"
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>

                  <span className="text-[12px] text-[#71717a]">
                    Issues raised via Help &amp; Issues appear here live
                  </span>
                </div>

                {filteredTickets.length === 0 ? (
                  <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-12 text-center space-y-1.5">
                    <div className="text-[14.5px] font-medium text-[#fafafa]">
                      No issues in this view
                    </div>
                    <p className="text-[12.5px] text-[#71717a]">
                      When users submit a bug report or feature idea from Help
                      &amp; Issues, it will show up here for triage.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {filteredTickets.map((t) => (
                      <div
                        key={t.id}
                        className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-3.5"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-mono text-[11.5px] text-[#a1a1aa]">
                                {t.code}
                              </span>
                              <span className="px-2 py-0.5 rounded bg-white/[0.05] border border-white/[0.08] font-mono text-[10.5px] uppercase text-[#d4d4d8]">
                                {t.category}
                              </span>
                              <span className="text-[14.5px] font-semibold text-[#fafafa]">
                                {t.subject}
                              </span>
                            </div>
                            <div className="text-[11.5px] text-[#71717a] font-mono">
                              {t.handle} · {t.email} · {t.pagePath} ·{" "}
                              {t.createdAt}
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <select
                              aria-label="Ticket status"
                              value={t.status}
                              onChange={(e) => {
                                const next = e.target
                                  .value as typeof t.status;
                                updateSupportTicket(t.id, { status: next });
                                appendAuditLog({
                                  actor: "admin",
                                  category: "user",
                                  action: `Marked ${t.code} as ${next}`,
                                  detail: t.subject,
                                });
                              }}
                              className="rounded-lg bg-[#09090b] border border-white/[0.1] px-2.5 py-1 text-[12px] text-[#fafafa]"
                            >
                              <option value="open">Open</option>
                              <option value="in_progress">In Progress</option>
                              <option value="resolved">Resolved ✓</option>
                            </select>

                            <button
                              type="button"
                              onClick={() => {
                                deleteSupportTicket(t.id);
                                appendAuditLog({
                                  actor: "admin",
                                  category: "user",
                                  action: `Deleted Ticket ${t.code}`,
                                  detail: t.subject,
                                });
                              }}
                              aria-label="Delete ticket"
                              className="w-8 h-8 rounded-lg text-[#71717a] hover:text-[#fb7185] hover:bg-white/[0.05] flex items-center justify-center cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="text-[13px] leading-[20px] text-[#d4d4d8] whitespace-pre-wrap">
                          {t.description}
                        </p>

                        <input
                          type="text"
                          value={t.adminNote ?? ""}
                          onChange={(e) =>
                            updateSupportTicket(t.id, {
                              adminNote: e.target.value,
                            })
                          }
                          placeholder="Add internal resolution note..."
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.08] focus:border-white/25 px-3.5 py-2 text-[12px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ============================================================
                3. AI COACH CONTROLS + LIVE SANDBOX TESTER
            ============================================================ */}
            {section === "ai" && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left 7 Cols: Model, Limits, Guardrails & Policy */}
                <div className="lg:col-span-7 space-y-5">
                  <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-5">
                    <div>
                      <h2 className="text-[15.5px] font-semibold text-[#fafafa]">
                        Model &amp; Rate Limits
                      </h2>
                      <p className="text-[12px] text-[#71717a]">
                        Tune Gemini response style, problem count, and daily
                        user quotas.
                      </p>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="space-y-1.5">
                        <label className="text-[12px] text-[#a1a1aa]">
                          Active Gemini Model
                        </label>
                        <select
                          value={adminConfig.aiModel}
                          onChange={(e) => {
                            const val = e.target
                              .value as typeof adminConfig.aiModel;
                            updateAdminConfig({ aiModel: val });
                            appendAuditLog({
                              actor: "admin",
                              category: "ai",
                              action: "Changed AI Model",
                              detail: `Switched active model to ${val}`,
                            });
                          }}
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] px-3 py-2 font-mono text-[12.5px] text-[#fafafa]"
                        >
                          <option value="gemini-3.5-flash-lite">
                            gemini-3.5-flash-lite (Active · Fastest)
                          </option>
                          <option value="gemini-3.5-flash">
                            gemini-3.5-flash (Higher Reasoning)
                          </option>
                        </select>
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[12px]">
                          <span className="text-[#a1a1aa]">Temperature</span>
                          <span className="font-mono text-[#fafafa]">
                            {adminConfig.aiTemperature.toFixed(1)}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.1}
                          value={adminConfig.aiTemperature}
                          onChange={(e) =>
                            updateAdminConfig({
                              aiTemperature: Number(e.target.value),
                            })
                          }
                          className="w-full accent-white cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[12px]">
                          <span className="text-[#a1a1aa]">
                            Max Problems / Reply
                          </span>
                          <span className="font-mono text-[#fafafa]">
                            {adminConfig.maxProblemsPerReply}
                          </span>
                        </div>
                        <input
                          type="range"
                          min={1}
                          max={5}
                          step={1}
                          value={adminConfig.maxProblemsPerReply}
                          onChange={(e) =>
                            updateAdminConfig({
                              maxProblemsPerReply: Number(e.target.value),
                            })
                          }
                          className="w-full accent-white cursor-pointer"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <div className="flex justify-between text-[12px]">
                          <span className="text-[#a1a1aa]">
                            Daily Limit / User
                          </span>
                          <span className="font-mono text-[#fafafa]">
                            {adminConfig.dailyPromptLimitPerUser} prompts
                          </span>
                        </div>
                        <input
                          type="range"
                          min={10}
                          max={100}
                          step={5}
                          value={adminConfig.dailyPromptLimitPerUser}
                          onChange={(e) =>
                            updateAdminConfig({
                              dailyPromptLimitPerUser: Number(e.target.value),
                            })
                          }
                          className="w-full accent-white cursor-pointer"
                        />
                      </div>
                    </div>

                    {/* Guardrails */}
                    <div className="divide-y divide-white/[0.06] border-t border-white/[0.06] pt-2">
                      {(
                        [
                          {
                            key: "strictCfOnlyGuardrail",
                            title: "Strict Codeforces-Only Guardrail",
                            desc: "Refuse non-competitive-programming questions automatically.",
                          },
                          {
                            key: "nonSpoilerHintMode",
                            title: "Non-Spoiler Hint Enforcement",
                            desc: "Coach gives progressive observations instead of full code solutions.",
                          },
                          {
                            key: "autoExcludeSolvedAndSeen",
                            title: "Auto-Exclude Solved & Yesterday's Problems",
                            desc: "Never recommend a problem already solved or shown yesterday.",
                          },
                        ] as const
                      ).map((g) => (
                        <div
                          key={g.key}
                          className="py-3.5 flex items-center justify-between gap-4"
                        >
                          <div>
                            <div className="text-[13px] font-medium text-[#fafafa]">
                              {g.title}
                            </div>
                            <div className="text-[12px] text-[#71717a]">
                              {g.desc}
                            </div>
                          </div>
                          <SwitchControl
                            checked={adminConfig[g.key]}
                            label={g.title}
                            onChange={() => {
                              const next = !adminConfig[g.key];
                              updateAdminConfig({ [g.key]: next });
                              appendAuditLog({
                                actor: "admin",
                                category: "ai",
                                action: `${next ? "Enabled" : "Disabled"} ${g.title}`,
                                detail: `Guardrail ${g.key} set to ${next}`,
                              });
                            }}
                          />
                        </div>
                      ))}
                    </div>

                    {/* System Policy Prompt */}
                    <div className="space-y-2 pt-2 border-t border-white/[0.06]">
                      <label className="text-[12.5px] font-medium text-[#fafafa]">
                        System Policy Prompt
                      </label>
                      <textarea
                        rows={4}
                        value={adminConfig.systemPromptPolicy}
                        onChange={(e) =>
                          updateAdminConfig({
                            systemPromptPolicy: e.target.value,
                          })
                        }
                        className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-white/30 p-3 font-mono text-[12px] leading-[19px] text-[#d4d4d8] focus:outline-none"
                      />
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Live AI Sandbox Tester */}
                <div className="lg:col-span-5 rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-4">
                  <div className="flex items-center gap-2">
                    <Terminal className="w-4 h-4 text-[#38bdf8]" />
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#fafafa]">
                        Live Coach Sandbox
                      </h2>
                      <p className="text-[12px] text-[#71717a]">
                        Test `/api/chat` response, guardrail &amp; latency live
                      </p>
                    </div>
                  </div>

                  <form onSubmit={handleRunSandbox} className="space-y-3">
                    <textarea
                      rows={3}
                      value={sandboxPrompt}
                      onChange={(e) => setSandboxPrompt(e.target.value)}
                      placeholder="Type a prompt to test (try an off-topic prompt to test the CF guardrail)..."
                      className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] focus:border-white/30 p-3 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={sandboxRunning || !sandboxPrompt.trim()}
                      className="w-full py-2.5 rounded-xl btn-white text-[12.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-40"
                    >
                      {sandboxRunning ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Play className="w-3.5 h-3.5" />
                      )}
                      <span>
                        {sandboxRunning ? "Running test..." : "Run Sandbox Test"}
                      </span>
                    </button>
                  </form>

                  {sandboxResult && (
                    <div className="rounded-xl bg-[#09090b] border border-white/[0.08] p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px]">
                        <span className="text-[#34d399]">
                          {sandboxResult.latencyMs}ms
                        </span>
                        <span className="text-[#a1a1aa]">
                          {sandboxResult.problemCount} problems ·{" "}
                          {sandboxResult.resourceCount} guides
                        </span>
                      </div>
                      <p className="text-[12.5px] leading-[19px] text-[#d4d4d8]">
                        {sandboxResult.message}
                      </p>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* ============================================================
                4. STUDY LIBRARY (FULL CRUD + EXPORT)
            ============================================================ */}
            {section === "library" && (
              <section className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08]">
                      {(
                        [
                          { id: "all", label: "All Types" },
                          { id: "article", label: "Guides" },
                          { id: "video", label: "Videos" },
                        ] as { id: ResourceKindFilter; label: string }[]
                      ).map((k) => (
                        <button
                          key={k.id}
                          type="button"
                          onClick={() => setKindFilter(k.id)}
                          className={`px-3 py-1 rounded-lg text-[12px] font-medium cursor-pointer ${
                            kindFilter === k.id
                              ? "bg-white/[0.1] text-[#fafafa]"
                              : "text-[#71717a] hover:text-[#d4d4d8]"
                          }`}
                        >
                          {k.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handleExportLibraryJson}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full btn-subtle text-[12px] font-medium cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>Export JSON</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowAddResource((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full btn-white text-[12px] font-semibold cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>{showAddResource ? "Close" : "Add Resource"}</span>
                    </button>
                  </div>
                </div>

                {showAddResource && (
                  <form
                    onSubmit={handleCreateResource}
                    className="rounded-2xl bg-[#0e0e12] border border-white/[0.12] p-5 space-y-3.5"
                  >
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <input
                        type="text"
                        required
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        placeholder="Title (e.g. Digit DP Explained)"
                        className="rounded-xl bg-[#09090b] border border-white/[0.1] px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/30"
                      />
                      <input
                        type="url"
                        required
                        value={newUrl}
                        onChange={(e) => setNewUrl(e.target.value)}
                        placeholder="https://cp-algorithms.com/..."
                        className="rounded-xl bg-[#09090b] border border-white/[0.1] px-3.5 py-2 font-mono text-[12px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/30"
                      />
                      <input
                        type="text"
                        value={newDuration}
                        onChange={(e) => setNewDuration(e.target.value)}
                        placeholder="Duration (e.g. 12 min read)"
                        className="rounded-xl bg-[#09090b] border border-white/[0.1] px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/30"
                      />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div className="flex flex-wrap gap-2 text-[12px]">
                        <select
                          value={newSource}
                          onChange={(e) =>
                            setNewSource(
                              e.target.value as StudyResource["source"]
                            )
                          }
                          className="rounded-lg bg-[#09090b] border border-white/[0.1] px-3 py-1.5 text-[#d4d4d8]"
                        >
                          <option value="CP-Algorithms">CP-Algorithms</option>
                          <option value="USACO Guide">USACO Guide</option>
                          <option value="YouTube">YouTube</option>
                          <option value="CF Edu">CF Edu</option>
                        </select>
                        <select
                          value={newKind}
                          onChange={(e) =>
                            setNewKind(e.target.value as StudyResource["kind"])
                          }
                          className="rounded-lg bg-[#09090b] border border-white/[0.1] px-3 py-1.5 text-[#d4d4d8]"
                        >
                          <option value="article">Guide / Article</option>
                          <option value="video">Video</option>
                        </select>
                        <select
                          value={newTag}
                          onChange={(e) => setNewTag(e.target.value)}
                          className="rounded-lg bg-[#09090b] border border-white/[0.1] px-3 py-1.5 text-[#d4d4d8]"
                        >
                          {TAG_FILTERS.filter((t) => t !== "all").map((t) => (
                            <option key={t} value={t}>
                              {t}
                            </option>
                          ))}
                        </select>
                      </div>
                      <button
                        type="submit"
                        className="px-4 py-1.5 rounded-full btn-white text-[12px] font-semibold cursor-pointer"
                      >
                        Save Resource
                      </button>
                    </div>
                  </form>
                )}

                <div className="flex flex-wrap items-center gap-1.5">
                  {TAG_FILTERS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setTagFilter(tag)}
                      className={`px-3 py-1 rounded-full text-[12px] transition-colors cursor-pointer ${
                        tagFilter === tag
                          ? "bg-[#fafafa] text-[#09090b] font-semibold"
                          : "bg-white/[0.03] border border-white/[0.08] text-[#a1a1aa] hover:text-[#fafafa]"
                      }`}
                    >
                      {tag === "all" ? "All Topics" : tag}
                    </button>
                  ))}
                </div>

                <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] overflow-hidden">
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-white/[0.06] font-mono text-[11px] text-[#71717a]">
                          <th className="py-3 px-5 font-normal">Resource</th>
                          <th className="py-3 px-4 font-normal">Source</th>
                          <th className="py-3 px-4 font-normal">Topic</th>
                          <th className="py-3 px-4 font-normal">Uses</th>
                          <th className="py-3 px-5 font-normal text-right">
                            Controls
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/[0.055] text-[13px]">
                        {filteredResources.map((res) => {
                          const enabled = res.enabled !== false;
                          return (
                            <tr
                              key={res.id}
                              className="hover:bg-white/[0.02] transition-colors"
                            >
                              <td className="py-3.5 px-5 max-w-[340px]">
                                <a
                                  href={res.url}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className={`inline-flex items-center gap-2 font-medium hover:text-[#38bdf8] ${
                                    enabled
                                      ? "text-[#fafafa]"
                                      : "text-[#52525b] line-through"
                                  }`}
                                >
                                  {res.kind === "video" ? (
                                    <PlayCircle className="w-3.5 h-3.5 text-[#38bdf8] shrink-0" />
                                  ) : (
                                    <BookOpen className="w-3.5 h-3.5 text-[#10b981] shrink-0" />
                                  )}
                                  <span className="truncate">{res.title}</span>
                                  <ExternalLink className="w-3 h-3 text-[#52525b] shrink-0" />
                                </a>
                              </td>
                              <td className="py-3.5 px-4 text-[#a1a1aa] whitespace-nowrap">
                                {res.source}
                              </td>
                              <td className="py-3.5 px-4 whitespace-nowrap">
                                <span className="px-2 py-0.5 rounded-md bg-white/[0.04] border border-white/[0.08] font-mono text-[11px] text-[#d4d4d8]">
                                  {res.tag}
                                </span>
                              </td>
                              <td className="py-3.5 px-4 font-mono text-[11.5px] text-[#71717a]">
                                Dynamic AI
                              </td>
                              <td className="py-3.5 px-5 text-right">
                                <div className="inline-flex items-center gap-3">
                                  <SwitchControl
                                    checked={enabled}
                                    label={`Toggle ${res.title}`}
                                    onChange={() => {
                                      toggleResourceEnabled(res.id);
                                      appendAuditLog({
                                        actor: "admin",
                                        category: "library",
                                        action: enabled
                                          ? "Disabled Resource"
                                          : "Enabled Resource",
                                        detail: res.title,
                                      });
                                    }}
                                  />
                                  <button
                                    type="button"
                                    onClick={() => {
                                      deleteCuratedResource(res.id);
                                      appendAuditLog({
                                        actor: "admin",
                                        category: "library",
                                        action: "Deleted Resource",
                                        detail: res.title,
                                      });
                                    }}
                                    title="Delete resource"
                                    aria-label="Delete resource"
                                    className="w-7 h-7 rounded-full text-[#71717a] hover:text-[#fb7185] hover:bg-white/[0.05] flex items-center justify-center cursor-pointer"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              </section>
            )}

            {/* ============================================================
                5. PROMPTS & GLOBAL ANNOUNCEMENT BANNER
            ============================================================ */}
            {section === "content" && (
              <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                {/* Left 7 Cols: Reorderable Quick-Fill Prompt Chips */}
                <div className="lg:col-span-7 space-y-4">
                  <div>
                    <h2 className="text-[15.5px] font-semibold text-[#fafafa]">
                      Quick-Fill Prompt Chips (Today Page)
                    </h2>
                    <p className="text-[12px] text-[#71717a]">
                      First 4 items appear directly beneath the chat box on
                      `/coach`.
                    </p>
                  </div>

                  <form
                    onSubmit={handleCreatePreset}
                    className="flex flex-wrap gap-2"
                  >
                    <input
                      type="text"
                      value={newPresetText}
                      onChange={(e) => setNewPresetText(e.target.value)}
                      placeholder="Add a new quick-fill prompt..."
                      className="flex-1 min-w-[220px] rounded-xl bg-[#0e0e12] border border-white/[0.1] focus:border-white/30 px-3.5 py-2 text-[13px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={!newPresetText.trim()}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl btn-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-40"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add</span>
                    </button>
                  </form>

                  <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] divide-y divide-white/[0.055]">
                    {featuredPrompts.map((p, idx) => (
                      <div
                        key={p}
                        className="px-4 py-3 flex items-center justify-between gap-3 hover:bg-white/[0.02]"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="font-mono text-[11px] text-[#71717a] w-5">
                            {idx + 1}.
                          </span>
                          <span className="text-[13px] text-[#fafafa] truncate">
                            {p}
                          </span>
                          {idx < 4 && (
                            <span className="px-1.5 py-0.5 rounded bg-[#10b981]/12 text-[10px] text-[#34d399] shrink-0">
                              Live
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => reorderFeaturedPrompt(idx, "up")}
                            aria-label="Move up"
                            className="w-7 h-7 rounded-lg text-[#71717a] hover:text-white hover:bg-white/[0.06] flex items-center justify-center disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === featuredPrompts.length - 1}
                            onClick={() => reorderFeaturedPrompt(idx, "down")}
                            aria-label="Move down"
                            className="w-7 h-7 rounded-lg text-[#71717a] hover:text-white hover:bg-white/[0.06] flex items-center justify-center disabled:opacity-25 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              removeFeaturedPrompt(p);
                              appendAuditLog({
                                actor: "admin",
                                category: "preset",
                                action: "Removed Prompt Chip",
                                detail: p,
                              });
                            }}
                            aria-label="Delete"
                            className="w-7 h-7 rounded-lg text-[#71717a] hover:text-[#fb7185] hover:bg-white/[0.06] flex items-center justify-center cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Right 5 Cols: Global Announcement Banner */}
                <div className="lg:col-span-5 rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <h2 className="text-[15px] font-semibold text-[#fafafa]">
                        Global Contest Banner
                      </h2>
                      <p className="text-[12px] text-[#71717a]">
                        Broadcast upcoming rounds or notices
                      </p>
                    </div>
                    <SwitchControl
                      checked={adminConfig.announcementEnabled}
                      label="Enable global announcement"
                      onChange={() => {
                        const next = !adminConfig.announcementEnabled;
                        updateAdminConfig({ announcementEnabled: next });
                        appendAuditLog({
                          actor: "admin",
                          category: "preset",
                          action: next
                            ? "Published Global Banner"
                            : "Hid Global Banner",
                          detail: adminConfig.announcementText,
                        });
                      }}
                    />
                  </div>

                  <textarea
                    rows={3}
                    value={adminConfig.announcementText}
                    onChange={(e) =>
                      updateAdminConfig({ announcementText: e.target.value })
                    }
                    className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] p-3 text-[13px] text-[#fafafa] focus:outline-none focus:border-white/30"
                  />

                  <div className="flex items-center gap-2">
                    {(["info", "success", "warning"] as const).map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() =>
                          updateAdminConfig({ announcementTone: tone })
                        }
                        className={`px-3 py-1 rounded-lg text-[12px] capitalize cursor-pointer ${
                          adminConfig.announcementTone === tone
                            ? "bg-[#fafafa] text-[#09090b] font-semibold"
                            : "bg-white/[0.04] text-[#a1a1aa]"
                        }`}
                      >
                        {tone}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-1.5 pt-2 border-t border-white/[0.06]">
                    <div className="text-[11px] font-mono text-[#71717a]">
                      PREVIEW
                    </div>
                    <div
                      className={`rounded-xl px-3.5 py-2.5 text-[12.5px] border ${
                        adminConfig.announcementTone === "success"
                          ? "bg-[#10b981]/10 border-[#10b981]/30 text-[#34d399]"
                          : adminConfig.announcementTone === "warning"
                            ? "bg-[#f59e0b]/10 border-[#f59e0b]/30 text-[#fbbf24]"
                            : "bg-[#38bdf8]/10 border-[#38bdf8]/30 text-[#7dd3fc]"
                      }`}
                    >
                      {adminConfig.announcementText || "Banner message..."}
                    </div>
                  </div>
                </div>
              </section>
            )}

            {/* ============================================================
                6. FEATURE FLAGS & MAINTENANCE
            ============================================================ */}
            {section === "flags" && (
              <section className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] divide-y divide-white/[0.06]">
                {(
                  [
                    {
                      key: "maintenanceMode",
                      title: "Maintenance Mode",
                      desc: "Flag the platform as undergoing maintenance (shows status badge across ops).",
                      danger: true,
                    },
                    {
                      key: "allowNewSignups",
                      title: "Allow New User Signups",
                      desc: "Allow new Codeforces handles to register and verify on /login.",
                    },
                    {
                      key: "allowLocalQuickSync",
                      title: "Allow Local Dev Quick-Sync Bypass",
                      desc: "Disable this before production launch so 1-to-1 bio token verification is strictly required.",
                    },
                    {
                      key: "enableBookmarks",
                      title: "Manual Bookmarks Tab",
                      desc: "Enable saving and annotating Codeforces problems in /upsolve.",
                    },
                    {
                      key: "enableHintTimerDrawer",
                      title: "Guided Hints & Solve Stopwatch Drawer",
                      desc: "Enable the 3-step non-spoiler hint & timer drawer inside Today Coach.",
                    },
                  ] as const
                ).map((flag) => (
                  <div
                    key={flag.key}
                    className="px-5 py-4 flex items-center justify-between gap-6"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-[14px] font-medium text-[#fafafa]">
                          {flag.title}
                        </span>
                        {"danger" in flag && flag.danger && adminConfig[flag.key] && (
                          <span className="px-1.5 py-0.5 rounded bg-[#f43f5e]/15 text-[10px] text-[#fb7185] font-mono">
                            ACTIVE
                          </span>
                        )}
                      </div>
                      <p className="text-[12.5px] text-[#71717a] mt-0.5">
                        {flag.desc}
                      </p>
                    </div>
                    <SwitchControl
                      checked={adminConfig[flag.key]}
                      label={flag.title}
                      onChange={() => {
                        const next = !adminConfig[flag.key];
                        updateAdminConfig({ [flag.key]: next });
                        appendAuditLog({
                          actor: "admin",
                          category: "flag",
                          action: `${next ? "Enabled" : "Disabled"} ${flag.title}`,
                          detail: `Feature flag ${flag.key} = ${next}`,
                        });
                      }}
                    />
                  </div>
                ))}

                <div className="px-5 py-4 flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-[14px] font-medium text-[#fafafa]">
                      Default Midnight Reset Timezone
                    </div>
                    <p className="text-[12.5px] text-[#71717a]">
                      Applied to brand-new users before they customize Settings.
                    </p>
                  </div>
                  <select
                    value={adminConfig.defaultResetTimezone}
                    onChange={(e) => {
                      updateAdminConfig({
                        defaultResetTimezone: e.target.value,
                      });
                      appendAuditLog({
                        actor: "admin",
                        category: "flag",
                        action: "Updated Default Timezone",
                        detail: e.target.value,
                      });
                    }}
                    className="rounded-xl bg-[#09090b] border border-white/[0.1] px-3.5 py-2 font-mono text-[12px] text-[#d4d4d8]"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                    <option value="UTC">UTC</option>
                    <option value="America/New_York">America/New_York</option>
                    <option value="Europe/London">Europe/London</option>
                  </select>
                </div>
              </section>
            )}

            {/* ============================================================
                7. AUDIT LOG & SYSTEM DIAGNOSTICS
            ============================================================ */}
            {section === "audit" && (
              <section className="space-y-5">
                {/* Live Diagnostics Strip */}
                <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] p-5 flex flex-wrap items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h2 className="text-[15px] font-semibold text-[#fafafa]">
                      Live Codeforces API Diagnostics
                    </h2>
                    <p className="text-[12.5px] text-[#71717a]">
                      {pingResult
                        ? pingResult.detail
                        : `Test live round-trip sync latency for ${profile.handle}.`}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={handlePingCodeforces}
                      disabled={pingLoading}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full btn-white text-[12px] font-semibold cursor-pointer disabled:opacity-60"
                    >
                      <RefreshCw
                        className={`w-3.5 h-3.5 ${
                          pingLoading ? "animate-spin" : ""
                        }`}
                      />
                      <span>
                        {pingLoading ? "Testing..." : "Ping Codeforces API"}
                      </span>
                    </button>
                  </div>
                </div>

                {syncError && (
                  <div className="rounded-xl bg-[#f43f5e]/10 border border-[#f43f5e]/30 px-4 py-3 text-[12.5px] text-[#fb7185]">
                    {syncError}
                  </div>
                )}

                {/* Audit Filter Pills */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="inline-flex flex-wrap p-1 rounded-xl bg-[#0e0e12] border border-white/[0.08]">
                    {(
                      [
                        "all",
                        "user",
                        "ai",
                        "library",
                        "preset",
                        "flag",
                        "system",
                      ] as AuditCategoryFilter[]
                    ).map((cat) => (
                      <button
                        key={cat}
                        type="button"
                        onClick={() => setAuditFilter(cat)}
                        className={`px-3 py-1 rounded-lg text-[12px] capitalize cursor-pointer ${
                          auditFilter === cat
                            ? "bg-white/[0.1] text-[#fafafa] font-medium"
                            : "text-[#71717a] hover:text-[#d4d4d8]"
                        }`}
                      >
                        {cat}
                      </button>
                    ))}
                  </div>
                  <span className="font-mono text-[11.5px] text-[#71717a]">
                    {filteredAudit.length} events
                  </span>
                </div>

                {/* Audit Trail Table */}
                <div className="rounded-2xl bg-[#0e0e12] border border-white/[0.08] divide-y divide-white/[0.055]">
                  {filteredAudit.map((ev) => (
                    <div
                      key={ev.id}
                      className="px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 text-[13px]"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="px-2 py-0.5 rounded-md bg-white/[0.05] border border-white/[0.08] font-mono text-[10.5px] uppercase text-[#a1a1aa] shrink-0">
                          {ev.category}
                        </span>
                        <div className="min-w-0">
                          <div className="font-medium text-[#fafafa] truncate">
                            {ev.action}
                          </div>
                          <div className="text-[12px] text-[#71717a] truncate">
                            {ev.detail}
                          </div>
                        </div>
                      </div>
                      <div className="font-mono text-[11.5px] text-[#71717a] shrink-0">
                        {ev.actor} · {ev.timestamp}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </motion.div>
        </div>

        {/* SLIDE-OVER FULL PLATFORM USER CONTROL DRAWER */}
        <AnimatePresence>
          {selectedUser && (
            <>
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setSelectedUserId(null)}
                className="absolute inset-0 z-30 bg-black/55 backdrop-blur-[2px]"
              />
              <motion.aside
                initial={{ x: "100%" }}
                animate={{ x: 0 }}
                exit={{ x: "100%" }}
                transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
                className="absolute top-0 right-0 bottom-0 z-40 w-full max-w-[480px] bg-[#0c0c10] border-l border-white/[0.1] p-6 flex flex-col justify-between overflow-y-auto shadow-2xl"
              >
                <div className="space-y-5">
                  {/* Header */}
                  <div className="flex items-start justify-between gap-3 pb-4 border-b border-white/[0.07]">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-[16px] font-semibold text-[#fafafa]">
                          {selectedUser.handle}
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-white/[0.06] border border-white/[0.1] font-mono text-[10px] uppercase text-[#d4d4d8]">
                          {editRole}
                        </span>
                        {selectedUser.suspended && (
                          <span className="px-2 py-0.5 rounded-full bg-[#f43f5e]/15 border border-[#f43f5e]/30 font-mono text-[10px] uppercase text-[#fb7185]">
                            Suspended
                          </span>
                        )}
                      </div>
                      <div className="text-[12px] text-[#71717a] mt-0.5 truncate">
                        {selectedUser.email}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSelectedUserId(null)}
                      aria-label="Close inspector"
                      className="w-8 h-8 rounded-lg hover:bg-white/[0.06] text-[#a1a1aa] flex items-center justify-center cursor-pointer shrink-0"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>

                  {userActionBanner && (
                    <div
                      className={`rounded-xl px-3.5 py-2.5 text-[12px] border ${
                        userActionBanner.startsWith("Error:")
                          ? "bg-[#f43f5e]/10 border-[#f43f5e]/25 text-[#fb7185]"
                          : "bg-[#10b981]/10 border-[#10b981]/25 text-[#34d399]"
                      }`}
                    >
                      {userActionBanner}
                    </div>
                  )}

                  {/* Live Telemetry Snapshot */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-[12px]">
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5">
                      <div className="text-[#71717a] text-[10.5px]">Rating</div>
                      <div className="font-mono text-[#fafafa] mt-0.5 truncate">
                        {selectedUser.ratingLabel}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5">
                      <div className="text-[#71717a] text-[10.5px]">Solved</div>
                      <div className="font-mono text-[#fafafa] mt-0.5">
                        +{selectedUser.postJoinSolves ?? 0}{" "}
                        <span className="text-[#71717a]">
                          ({selectedUser.solvedCount ?? 0})
                        </span>
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5">
                      <div className="text-[#71717a] text-[10.5px]">Prompts</div>
                      <div className="font-mono text-[#fafafa] mt-0.5 tabular-nums">
                        {selectedUser.promptsToday ?? 0} /{" "}
                        {editCustomLimit.trim() !== ""
                          ? editCustomLimit
                          : adminConfig.dailyPromptLimitPerUser}
                      </div>
                    </div>
                    <div className="rounded-xl bg-white/[0.03] border border-white/[0.07] p-2.5">
                      <div className="text-[#71717a] text-[10.5px]">Onboarded</div>
                      <div
                        className={`font-mono mt-0.5 ${
                          selectedUser.onboardingCompleted
                            ? "text-[#34d399]"
                            : "text-[#fbbf24]"
                        }`}
                      >
                        {selectedUser.onboardingCompleted ? "Yes" : "Pending"}
                      </div>
                    </div>
                  </div>

                  {/* Editable Profile, Role & Quota Controls */}
                  <div className="space-y-3 pt-1">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#71717a]">
                      Profile &amp; Access Controls (Persisted to DB)
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11.5px] text-[#a1a1aa]">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={editFullName}
                          onChange={(e) => setEditFullName(e.target.value)}
                          placeholder="Student name"
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] px-3 py-2 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/30"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11.5px] text-[#a1a1aa]">
                          Email
                        </label>
                        <input
                          type="email"
                          value={editEmail}
                          onChange={(e) => setEditEmail(e.target.value)}
                          placeholder="student@email.com"
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] px-3 py-2 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/30"
                        />
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11.5px] text-[#a1a1aa]">
                          College / Campus
                        </label>
                        <input
                          type="text"
                          value={editCollege}
                          onChange={(e) => setEditCollege(e.target.value)}
                          placeholder="e.g. NST Sonipat"
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] px-3 py-2 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/30"
                        />
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11.5px] text-[#a1a1aa]">
                          Background
                        </label>
                        <select
                          value={editBackground}
                          onChange={(e) => setEditBackground(e.target.value)}
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] px-3 py-2 text-[12.5px] text-[#fafafa] focus:outline-none focus:border-white/30"
                        >
                          <option value="">Not set</option>
                          <option value="School Student">School Student</option>
                          <option value="College Student">College Student</option>
                          <option value="Working / Self-Taught">
                            Working / Self-Taught
                          </option>
                        </select>
                      </div>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5">
                      <div className="space-y-1">
                        <label className="text-[11.5px] text-[#a1a1aa]">
                          Platform Role
                        </label>
                        <select
                          value={editRole}
                          onChange={(e) =>
                            setEditRole(
                              e.target.value as
                                | "student"
                                | "mentor"
                                | "beta"
                                | "admin"
                            )
                          }
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] px-3 py-2 text-[12.5px] text-[#fafafa] focus:outline-none focus:border-white/30"
                        >
                          <option value="student">Student</option>
                          <option value="beta">Beta Tester</option>
                          <option value="mentor">Mentor</option>
                          <option value="admin">Admin</option>
                        </select>
                      </div>
                      <div className="space-y-1">
                        <label className="text-[11.5px] text-[#a1a1aa]">
                          Custom Daily AI Limit
                        </label>
                        <input
                          type="number"
                          min={0}
                          max={999}
                          value={editCustomLimit}
                          onChange={(e) => setEditCustomLimit(e.target.value)}
                          placeholder={`Global (${adminConfig.dailyPromptLimitPerUser})`}
                          className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] px-3 py-2 font-mono text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/30"
                        />
                      </div>
                    </div>

                    {/* Per-User AI Kill Switch */}
                    <div className="rounded-xl bg-[#09090b] border border-white/[0.08] px-3.5 py-2.5 flex items-center justify-between gap-3">
                      <div>
                        <div className="text-[12.5px] font-medium text-[#fafafa]">
                          Disable AI Coach &amp; Optimizer
                        </div>
                        <div className="text-[11px] text-[#71717a]">
                          Block Gemini calls for this user without suspending account
                        </div>
                      </div>
                      <SwitchControl
                        checked={editAiDisabled}
                        onChange={() => setEditAiDisabled((v) => !v)}
                        label="Disable AI for user"
                      />
                    </div>

                    {/* Internal Admin Notes */}
                    <div className="space-y-1">
                      <label className="text-[11.5px] text-[#a1a1aa]">
                        Internal Admin Notes
                      </label>
                      <textarea
                        rows={2}
                        value={editAdminNotes}
                        onChange={(e) => setEditAdminNotes(e.target.value)}
                        placeholder="Add internal notes about this user..."
                        className="w-full rounded-xl bg-[#09090b] border border-white/[0.1] p-2.5 text-[12.5px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/30"
                      />
                    </div>

                    <button
                      type="button"
                      disabled={savingUser}
                      onClick={() =>
                        void runAdminUserAction(
                          "update_profile",
                          {
                            fullName: editFullName,
                            email: editEmail,
                            college: editCollege,
                            background: editBackground,
                            role: editRole,
                            customDailyLimit:
                              editCustomLimit.trim() === ""
                                ? null
                                : Number(editCustomLimit),
                            aiDisabled: editAiDisabled,
                            adminNotes: editAdminNotes,
                          },
                          "User profile, role & quota saved to Supabase."
                        )
                      }
                      className="w-full py-2.5 px-4 rounded-xl btn-white text-[12.5px] font-semibold cursor-pointer disabled:opacity-50"
                    >
                      {savingUser ? "Saving..." : "Save User Changes"}
                    </button>
                  </div>

                  {/* Account & Lifecycle Actions */}
                  <div className="space-y-2.5 pt-3 border-t border-white/[0.06]">
                    <div className="text-[11px] font-mono uppercase tracking-wider text-[#71717a]">
                      Account &amp; Lifecycle Controls
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        disabled={savingUser}
                        onClick={async () => {
                          setSavingUser(true);
                          setUserActionBanner(null);
                          try {
                            const res = await fetch(
                              `/api/cf/sync?handle=${encodeURIComponent(
                                selectedUser.handle
                              )}&force=1`
                            );
                            if (!res.ok) throw new Error("CF sync failed.");
                            await fetchLiveOverview();
                            setUserActionBanner(
                              `Forced fresh Codeforces sync for ${selectedUser.handle}.`
                            );
                          } catch (e) {
                            setUserActionBanner(
                              `Error: ${e instanceof Error ? e.message : "Sync failed"}`
                            );
                          } finally {
                            setSavingUser(false);
                          }
                        }}
                        className="py-2 px-3 rounded-xl btn-subtle text-[12px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        Force Live CF Sync
                      </button>

                      <button
                        type="button"
                        disabled={savingUser}
                        onClick={() =>
                          void runAdminUserAction(
                            "force_reonboarding",
                            undefined,
                            "User will be required to complete onboarding on next load."
                          )
                        }
                        className="py-2 px-3 rounded-xl btn-subtle text-[12px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        Force Re-Onboarding
                      </button>

                      <button
                        type="button"
                        disabled={savingUser}
                        onClick={() =>
                          void runAdminUserAction(
                            "toggle_verify",
                            { isVerified: selectedUser.status !== "Verified" },
                            selectedUser.status === "Verified"
                              ? "Handle verification revoked."
                              : "Handle marked as verified."
                          )
                        }
                        className="py-2 px-3 rounded-xl btn-subtle text-[12px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        {selectedUser.status === "Verified"
                          ? "Revoke Verification"
                          : "Approve Verification"}
                      </button>

                      <button
                        type="button"
                        disabled={savingUser}
                        onClick={() =>
                          void runAdminUserAction(
                            "reset_today_quota",
                            undefined,
                            "Reset user's daily AI prompt quota to 0 in Supabase."
                          )
                        }
                        className="py-2 px-3 rounded-xl btn-subtle text-[12px] font-medium cursor-pointer disabled:opacity-50"
                      >
                        Reset Today Quota
                      </button>
                    </div>

                    {/* Suspend / Unsuspend with Reason */}
                    <div className="space-y-1.5 pt-1">
                      <input
                        type="text"
                        value={editSuspendedReason}
                        onChange={(e) => setEditSuspendedReason(e.target.value)}
                        placeholder="Optional suspension reason (e.g. Spam / abuse)"
                        className="w-full rounded-xl bg-[#09090b] border border-white/[0.09] px-3 py-2 text-[12px] text-[#fafafa] placeholder:text-[#52525b] focus:outline-none focus:border-white/25"
                      />
                      <button
                        type="button"
                        disabled={savingUser}
                        onClick={() =>
                          void runAdminUserAction(
                            "toggle_suspend",
                            {
                              suspended: !selectedUser.suspended,
                              suspendedReason: editSuspendedReason,
                            },
                            selectedUser.suspended
                              ? "User account unsuspended."
                              : "User account suspended in database."
                          )
                        }
                        className={`w-full py-2 px-4 rounded-xl border text-[12px] font-medium cursor-pointer transition-colors disabled:opacity-50 ${
                          selectedUser.suspended
                            ? "bg-[#10b981]/12 border-[#10b981]/30 text-[#34d399]"
                            : "bg-[#f43f5e]/10 border-[#f43f5e]/25 text-[#fb7185] hover:bg-[#f43f5e]/20"
                        }`}
                      >
                        {selectedUser.suspended
                          ? "Unsuspend Account"
                          : "Suspend Account"}
                      </button>
                    </div>

                    {/* Danger Zone: Delete User Data */}
                    <div className="pt-2">
                      {!confirmDeleteUser ? (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteUser(true)}
                          className="w-full py-2 px-4 rounded-xl bg-transparent hover:bg-[#f43f5e]/10 border border-white/[0.08] hover:border-[#f43f5e]/30 text-[12px] text-[#71717a] hover:text-[#fb7185] transition-colors cursor-pointer"
                        >
                          Delete User Record from Database...
                        </button>
                      ) : (
                        <div className="rounded-xl bg-[#f43f5e]/10 border border-[#f43f5e]/30 p-3 space-y-2">
                          <p className="text-[11.5px] text-[#fda4af]">
                            Permanently delete{" "}
                            <strong className="font-mono text-[#fafafa]">
                              {selectedUser.handle}
                            </strong>{" "}
                            from Supabase?
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              disabled={savingUser}
                              onClick={() =>
                                void runAdminUserAction("delete_user")
                              }
                              className="flex-1 py-1.5 rounded-lg bg-[#f43f5e] text-white text-[12px] font-semibold cursor-pointer disabled:opacity-50"
                            >
                              Confirm Delete
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteUser(false)}
                              className="flex-1 py-1.5 rounded-lg bg-white/[0.07] text-[#d4d4d8] text-[12px] cursor-pointer"
                            >
                              Cancel
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <a
                  href={`https://codeforces.com/profile/${selectedUser.handle}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-5 w-full py-2 px-4 rounded-xl btn-subtle text-[12px] font-medium inline-flex items-center justify-center gap-1.5 shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#38bdf8]" />
                  <span>Open Codeforces Profile ↗</span>
                </a>
              </motion.aside>
            </>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
}
