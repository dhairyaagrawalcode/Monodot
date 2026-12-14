"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  AdminAuditEntry,
  AdminConfig,
  AdminVerificationLog,
  BookmarkedProblem,
  CFAnalyticsData,
  CFProfile,
  ChatMessage,
  DailyChatSession,
  StudyResource,
  SupportTicket,
  UserSettings,
} from "@/types/monodot";
import { CURATED_CP_RESOURCES } from "@/lib/cf/curated-resources";

const DEFAULT_SETTINGS: UserSettings = {
  targetRating: 1600,
  targetRankLabel: "Expert",
  dailyProblemGoal: 3,
  spoilerShield: true,
  learningFormat: "balanced",
  preferredLanguage: "C++20",
  timezone: "Asia/Kolkata",
};

const DEFAULT_PROFILE: CFProfile = {
  handle: "",
  rating: 0,
  maxRating: 0,
  rank: "Unrated",
  maxRank: "Unrated",
  isVerified: false,
  googleEmail: "",
  lastSyncedAt: "",
};

const DEFAULT_FEATURED_PROMPTS: string[] = [
  "Post-contest #992 diagnosis & study docs",
  "Give me 2 normal chill problems — not feeling good today",
  "45m speed drill on Dynamic Programming",
  "Stretch set toward 1600 Expert",
  "Best videos & guides for Div.2 C Greedy",
];

const DEFAULT_VERIFICATION_LOGS: AdminVerificationLog[] = [];

const DEFAULT_ADMIN_CONFIG: AdminConfig = {
  aiModel: "gemini-3.5-flash-lite",
  aiTemperature: 0.4,
  maxProblemsPerReply: 3,
  dailyPromptLimitPerUser: 40,
  strictCfOnlyGuardrail: true,
  nonSpoilerHintMode: true,
  autoExcludeSolvedAndSeen: true,
  systemPromptPolicy:
    "You are Monodot AI Coach, strictly limited to Codeforces competitive programming, algorithms, data structures, and contest upsolving. Never output full copy-paste code solutions unless explicitly asked; guide users with progressive observations and curated docs/videos.",
  announcementEnabled: false,
  announcementText:
    "Codeforces Round #995 (Div. 2) starts tonight — warm up with 2 timed problems in Today Coach.",
  announcementTone: "info",
  maintenanceMode: false,
  allowNewSignups: true,
  allowLocalQuickSync: false,
  enableBookmarks: true,
  enableHintTimerDrawer: true,
  defaultResetTimezone: "Asia/Kolkata",
};

const DEFAULT_AUDIT_LOGS: AdminAuditEntry[] = [];

const DEFAULT_ANALYTICS: CFAnalyticsData = {
  solvedTodayCount: 0,
  totalSolvedCount: 0,
  solvedProblemIds: [],
  solvedSubmissions: [],
  attemptedProblemMap: {},
  last5AvgPerf: 0,
  momentumDelta: 0,
  contests: [],
  tagStats: [],
  speedByIndex: [],
  verdicts: {
    ac: 0,
    wa: 0,
    tle: 0,
    rte: 0,
    mle: 0,
    other: 0,
    earlyWaCount: 0,
    estimatedPenaltyLoss: 0,
  },
  ratingBuckets: [],
  activityByDay: {},
};

const STORAGE_KEYS = {
  PROFILE: "monodot_v1_profile",
  ANALYTICS: "monodot_v1_analytics",
  SETTINGS: "monodot_v1_settings",
  DAILY_CHAT: "monodot_v1_daily_chat",
  SEEN_PROBLEMS: "monodot_v1_seen_problems",
  RESOURCES: "monodot_v1_admin_resources",
  PROMPTS: "monodot_v1_admin_prompts",
  VERIFY_LOGS: "monodot_v1_verify_logs",
};

export function getDateKeyForTimezone(timezone: string): string {
  try {
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getRemainingUntilMidnightLabel(timezone: string): string {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      hour12: false,
      hour: "2-digit",
      minute: "2-digit",
    }).formatToParts(new Date());
    const hour = Number(parts.find((p) => p.type === "hour")?.value ?? "0") % 24;
    const minute = Number(parts.find((p) => p.type === "minute")?.value ?? "0");
    const remTotal = Math.max(1, 24 * 60 - (hour * 60 + minute));
    return `${Math.floor(remTotal / 60)}h ${String(remTotal % 60).padStart(
      2,
      "0"
    )}m`;
  } catch {
    return "12h 00m";
  }
}

interface MonodotContextValue {
  hydrated: boolean;
  profile: CFProfile;
  analytics: CFAnalyticsData;
  settings: UserSettings;
  dailySession: DailyChatSession;
  dailyPromptsUsed: number;
  dailyPromptLimit: number;
  recordDailyPromptUsed: () => void;
  seenProblemIds: string[];
  bookmarks: BookmarkedProblem[];
  curatedResources: StudyResource[];
  featuredPrompts: string[];
  verificationLogs: AdminVerificationLog[];
  adminConfig: AdminConfig;
  adminAuditLogs: AdminAuditEntry[];
  supportTickets: SupportTicket[];
  isDeviceLoggedIn: boolean;
  accountSuspended: { suspended: boolean; reason: string };
  aiDisabledForUser: boolean;
  onboardingStage: "none" | "form";
  isSyncing: boolean;
  syncError: string | null;
  timeRemainingLabel: string;
  draftPrompt: string;
  setDraftPrompt: (val: string) => void;
  sidebarCollapsed: boolean;
  setSidebarCollapsed: (next: boolean | ((prev: boolean) => boolean)) => void;
  sidebarWidth: number;
  setSidebarWidth: (next: number | ((prev: number) => number)) => void;
  isBookmarked: (problemId: string) => boolean;
  toggleBookmark: (problem: Omit<BookmarkedProblem, "savedAt">) => void;
  addBookmark: (problem: Omit<BookmarkedProblem, "savedAt">) => void;
  removeBookmark: (problemId: string) => void;
  updateBookmarkNote: (problemId: string, note: string) => void;
  updateSettings: (next: Partial<UserSettings>) => void;
  setVerifiedAccount: (profile: CFProfile, analytics: CFAnalyticsData) => void;
  syncCodeforcesNow: () => Promise<void>;
  appendMessages: (msgs: ChatMessage[], newProblemIds?: string[]) => void;
  clearTodaysDesk: () => void;
  toggleResourceEnabled: (id: string) => void;
  addCuratedResource: (res: Omit<StudyResource, "id" | "enabled">) => void;
  deleteCuratedResource: (id: string) => void;
  addFeaturedPrompt: (text: string) => void;
  removeFeaturedPrompt: (text: string) => void;
  reorderFeaturedPrompt: (index: number, direction: "up" | "down") => void;
  updateVerificationStatus: (
    id: string,
    status: AdminVerificationLog["status"]
  ) => void;
  updateUserRecord: (
    id: string,
    patch: Partial<AdminVerificationLog>
  ) => void;
  updateAdminConfig: (patch: Partial<AdminConfig>) => void;
  appendAuditLog: (
    entry: Omit<AdminAuditEntry, "id" | "timestamp">
  ) => void;
  submitSupportTicket: (
    ticket: Omit<SupportTicket, "id" | "code" | "status" | "createdAt">
  ) => SupportTicket;
  updateSupportTicket: (
    id: string,
    patch: Partial<Pick<SupportTicket, "status" | "adminNote">>
  ) => void;
  deleteSupportTicket: (id: string) => void;
  saveOnboardingProfile: (details: {
    fullName: string;
    age?: number;
    email: string;
    background: NonNullable<CFProfile["background"]>;
    college?: string;
    targetRating: number;
    targetRankLabel: string;
    dailyProblemGoal: number;
    preferredLanguage: UserSettings["preferredLanguage"];
  }) => void;
  dismissOnboarding: () => void;
  signOutDevice: () => void;
}

const MonodotContext = createContext<MonodotContextValue | null>(null);

export function MonodotProvider({ children }: { children: React.ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [profile, setProfile] = useState<CFProfile>(DEFAULT_PROFILE);
  const [analytics, setAnalytics] = useState<CFAnalyticsData>(DEFAULT_ANALYTICS);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [seenProblemIds, setSeenProblemIds] = useState<string[]>([]);
  const [bookmarks, setBookmarks] = useState<BookmarkedProblem[]>([]);
  const [curatedResources, setCuratedResources] = useState<StudyResource[]>(
    CURATED_CP_RESOURCES.map((r) => ({ ...r, enabled: true }))
  );
  const [featuredPrompts, setFeaturedPrompts] = useState<string[]>(
    DEFAULT_FEATURED_PROMPTS
  );
  const [verificationLogs, setVerificationLogs] = useState<
    AdminVerificationLog[]
  >(DEFAULT_VERIFICATION_LOGS);
  const [adminConfig, setAdminConfig] =
    useState<AdminConfig>(DEFAULT_ADMIN_CONFIG);
  const [adminAuditLogs, setAdminAuditLogs] =
    useState<AdminAuditEntry[]>(DEFAULT_AUDIT_LOGS);
  const [supportTickets, setSupportTickets] = useState<SupportTicket[]>([]);
  const [onboardedHandles, setOnboardedHandles] = useState<string[]>([]);
  const onboardedHandlesRef = useRef<string[]>([]);
  const [onboardingStage, setOnboardingStage] = useState<"none" | "form">(
    "none"
  );
  const [isDeviceLoggedIn, setIsDeviceLoggedIn] = useState(false);
  const [accountSuspended, setAccountSuspended] = useState<{
    suspended: boolean;
    reason: string;
  }>({ suspended: false, reason: "" });
  const [aiDisabledForUser, setAiDisabledForUser] = useState(false);
  const [userCustomDailyLimit, setUserCustomDailyLimit] = useState<
    number | null
  >(null);
  const [dailySession, setDailySession] = useState<DailyChatSession>({
    dateKey: "",
    messages: [],
  });
  const [dailyPromptsUsed, setDailyPromptsUsed] = useState(0);
  const [isSyncing, setIsSyncing] = useState(false);
  const [syncError, setSyncError] = useState<string | null>(null);
  const [timeRemainingLabel, setTimeRemainingLabel] = useState("14h 18m");
  const [draftPrompt, setDraftPrompt] = useState("");
  const [sidebarCollapsed, setSidebarCollapsedState] = useState(false);
  const [sidebarWidth, setSidebarWidthState] = useState(228);
  const sidebarCollapsedRef = useRef(false);
  const sidebarWidthRef = useRef(228);

  const syncSidebarCssVars = useCallback((collapsedVal: boolean, widthVal: number) => {
    if (typeof document === "undefined") return;
    const effectiveW = collapsedVal ? 60 : widthVal;
    document.documentElement.style.setProperty(
      "--monodot-sidebar-w",
      `${effectiveW}px`
    );
    if (collapsedVal) {
      document.documentElement.setAttribute("data-sidebar-collapsed", "1");
    } else {
      document.documentElement.removeAttribute("data-sidebar-collapsed");
    }
  }, []);

  const setSidebarCollapsed = useCallback(
    (next: boolean | ((prev: boolean) => boolean)) => {
      const resolved =
        typeof next === "function" ? next(sidebarCollapsedRef.current) : next;
      sidebarCollapsedRef.current = resolved;
      setSidebarCollapsedState(resolved);
      try {
        localStorage.setItem(
          "monodot_sidebar_collapsed_v1",
          resolved ? "1" : "0"
        );
      } catch {}
      syncSidebarCssVars(resolved, sidebarWidthRef.current);
    },
    [syncSidebarCssVars]
  );

  const setSidebarWidth = useCallback(
    (next: number | ((prev: number) => number)) => {
      const resolved =
        typeof next === "function" ? next(sidebarWidthRef.current) : next;
      sidebarWidthRef.current = resolved;
      setSidebarWidthState(resolved);
      try {
        localStorage.setItem("monodot_sidebar_width_v1", String(resolved));
      } catch {}
      syncSidebarCssVars(sidebarCollapsedRef.current, resolved);
    },
    [syncSidebarCssVars]
  );

  // Strictly dark theme locked permanently
  useEffect(() => {
    document.documentElement.classList.add("dark");
    document.documentElement.classList.remove("light");
  }, []);

  useEffect(() => {
    try {
      const savedSettingsRaw = localStorage.getItem(STORAGE_KEYS.SETTINGS);
      const loadedSettings: UserSettings = savedSettingsRaw
        ? { ...DEFAULT_SETTINGS, ...JSON.parse(savedSettingsRaw) }
        : DEFAULT_SETTINGS;
      setSettings(loadedSettings);

      const savedProfileRaw = localStorage.getItem(STORAGE_KEYS.PROFILE);
      if (savedProfileRaw) {
        const parsedProfile: CFProfile = JSON.parse(savedProfileRaw);
        setProfile(parsedProfile);
        if (parsedProfile?.handle && parsedProfile?.isVerified) {
          setIsDeviceLoggedIn(true);
        }
      }

      const savedAnalyticsRaw = localStorage.getItem(STORAGE_KEYS.ANALYTICS);
      if (savedAnalyticsRaw) setAnalytics(JSON.parse(savedAnalyticsRaw));

      const savedResourcesRaw = localStorage.getItem(STORAGE_KEYS.RESOURCES);
      if (savedResourcesRaw) setCuratedResources(JSON.parse(savedResourcesRaw));

      const savedPromptsRaw = localStorage.getItem(STORAGE_KEYS.PROMPTS);
      if (savedPromptsRaw) setFeaturedPrompts(JSON.parse(savedPromptsRaw));

      const savedLogsRaw = localStorage.getItem(STORAGE_KEYS.VERIFY_LOGS);
      if (savedLogsRaw) setVerificationLogs(JSON.parse(savedLogsRaw));

      const savedCollapsed = localStorage.getItem("monodot_sidebar_collapsed_v1") === "1";
      sidebarCollapsedRef.current = savedCollapsed;
      if (savedCollapsed) setSidebarCollapsedState(true);
      const savedSidebarW = Number(localStorage.getItem("monodot_sidebar_width_v1"));
      let resolvedW = 228;
      if (Number.isFinite(savedSidebarW) && savedSidebarW >= 192) {
        const maxW = Math.max(192, Math.floor(window.innerWidth * 0.25));
        resolvedW = Math.min(savedSidebarW, maxW);
        sidebarWidthRef.current = resolvedW;
        setSidebarWidthState(resolvedW);
      }
      // Start closed at 60px on fresh page load; AppShell glides it smoothly open if !savedCollapsed
      syncSidebarCssVars(true, resolvedW);

      const savedSeenRaw = localStorage.getItem(STORAGE_KEYS.SEEN_PROBLEMS);
      const loadedSeen: string[] = savedSeenRaw ? JSON.parse(savedSeenRaw) : [];

      const savedBookmarksRaw = localStorage.getItem("monodot_bookmarks_v1");
      if (savedBookmarksRaw) {
        setBookmarks(JSON.parse(savedBookmarksRaw));
      }

      const savedAdminConfigRaw = localStorage.getItem("monodot_admin_config_v1");
      if (savedAdminConfigRaw) {
        const parsedCfg = JSON.parse(savedAdminConfigRaw) as Partial<AdminConfig> & {
          aiModel?: string;
        };
        const normalizedModel: AdminConfig["aiModel"] =
          parsedCfg.aiModel === "gemini-3.5-flash"
            ? "gemini-3.5-flash"
            : "gemini-3.5-flash-lite";
        setAdminConfig({
          ...DEFAULT_ADMIN_CONFIG,
          ...parsedCfg,
          aiModel: normalizedModel,
        });
      }

      const savedAuditRaw = localStorage.getItem("monodot_admin_audit_v1");
      if (savedAuditRaw) {
        setAdminAuditLogs(JSON.parse(savedAuditRaw));
      }

      const savedTicketsRaw = localStorage.getItem("monodot_tickets_v1");
      if (savedTicketsRaw) {
        setSupportTickets(JSON.parse(savedTicketsRaw));
      }

      const savedOnboardedRaw = localStorage.getItem(
        "monodot_onboarded_handles_v1"
      );
      if (savedOnboardedRaw) {
        const parsed: string[] = JSON.parse(savedOnboardedRaw);
        onboardedHandlesRef.current = parsed;
        setOnboardedHandles(parsed);
      }

      const todayKey = getDateKeyForTimezone(loadedSettings.timezone);
      const savedChatRaw = localStorage.getItem(STORAGE_KEYS.DAILY_CHAT);

      if (savedChatRaw) {
        const parsedChat: DailyChatSession = JSON.parse(savedChatRaw);
        if (parsedChat.dateKey === todayKey) {
          setDailySession(parsedChat);
          setSeenProblemIds(loadedSeen);
        } else {
          // New calendar day -> reset chat & archive recommended problems
          const yesterdayIds = (parsedChat.messages ?? []).flatMap((m) =>
            (m.problems ?? []).map((p) => p.problemId)
          );
          const mergedSeen = Array.from(
            new Set([...loadedSeen, ...yesterdayIds])
          );
          setSeenProblemIds(mergedSeen);
          localStorage.setItem(
            STORAGE_KEYS.SEEN_PROBLEMS,
            JSON.stringify(mergedSeen)
          );

          const fresh: DailyChatSession = { dateKey: todayKey, messages: [] };
          setDailySession(fresh);
          localStorage.setItem(STORAGE_KEYS.DAILY_CHAT, JSON.stringify(fresh));
        }
      } else {
        setSeenProblemIds(loadedSeen);
        setDailySession({ dateKey: todayKey, messages: [] });
      }
    } catch {
      // ignore corrupted storage
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    const tick = () => {
      setTimeRemainingLabel(getRemainingUntilMidnightLabel(settings.timezone));
      const nowKey = getDateKeyForTimezone(settings.timezone);
      setDailySession((prev) => {
        if (prev.dateKey && prev.dateKey !== nowKey) {
          const fresh: DailyChatSession = { dateKey: nowKey, messages: [] };
          try {
            localStorage.setItem(
              STORAGE_KEYS.DAILY_CHAT,
              JSON.stringify(fresh)
            );
          } catch {}
          return fresh;
        }
        return prev;
      });
    };
    tick();
    const id = setInterval(tick, 30000);
    return () => clearInterval(id);
  }, [settings.timezone]);

  const updateSettings = useCallback((next: Partial<UserSettings>) => {
    setSettings((prev) => {
      const updated = { ...prev, ...next };
      try {
        localStorage.setItem(STORAGE_KEYS.SETTINGS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const setVerifiedAccount = useCallback(
    (nextProfile: CFProfile, nextAnalytics: CFAnalyticsData) => {
      const normalizedHandle = nextProfile.handle.trim().toLowerCase();

      let mergedProfile: CFProfile = nextProfile;
      setProfile((prev) => {
        const sameHandle =
          prev.handle.trim().toLowerCase() === normalizedHandle;
        const incomingEmail =
          nextProfile.googleEmail &&
          nextProfile.googleEmail !== "usemonodot.dev@gmail.com"
            ? nextProfile.googleEmail
            : "";
        const preservedEmail =
          prev.googleEmail && prev.googleEmail !== "usemonodot.dev@gmail.com"
            ? prev.googleEmail
            : "";

        mergedProfile = {
          ...nextProfile,
          googleEmail: incomingEmail || (sameHandle ? preservedEmail : ""),
          fullName: nextProfile.fullName ?? (sameHandle ? prev.fullName : undefined),
          age: nextProfile.age ?? (sameHandle ? prev.age : undefined),
          background:
            nextProfile.background ?? (sameHandle ? prev.background : undefined),
          college: nextProfile.college ?? (sameHandle ? prev.college : undefined),
        };
        try {
          localStorage.setItem(
            STORAGE_KEYS.PROFILE,
            JSON.stringify(mergedProfile)
          );
        } catch {}
        return mergedProfile;
      });
      setAnalytics(nextAnalytics);
      setIsDeviceLoggedIn(true);
      const alreadyOnboarded =
        Boolean(mergedProfile.monodotMeta?.onboardingCompleted) ||
        (Boolean(mergedProfile.fullName?.trim()) &&
          Boolean(mergedProfile.googleEmail?.trim()));
      if (!alreadyOnboarded) {
        setOnboardingStage("form");
      }
      setVerificationLogs((prev) => {
        const entry: AdminVerificationLog = {
          id: `v-${Date.now()}`,
          handle: nextProfile.handle,
          email: mergedProfile.googleEmail,
          ratingLabel: `${nextProfile.rating} ${nextProfile.rank}`,
          status: "Verified",
          timestampLabel: "Just now",
        };
        const updated = [
          entry,
          ...prev.filter((p) => p.handle !== nextProfile.handle),
        ].slice(0, 8);
        try {
          localStorage.setItem(
            STORAGE_KEYS.VERIFY_LOGS,
            JSON.stringify(updated)
          );
        } catch {}
        return updated;
      });
      try {
        localStorage.setItem(
          STORAGE_KEYS.ANALYTICS,
          JSON.stringify(nextAnalytics)
        );
      } catch {}
    },
    []
  );

  const syncCodeforcesNow = useCallback(async () => {
    if (!profile.handle || isSyncing) return;
    setIsSyncing(true);
    setSyncError(null);
    try {
      const params = new URLSearchParams({
        handle: profile.handle,
        timezone: settings.timezone,
        targetRating: String(settings.targetRating),
        email: profile.googleEmail || "",
      });
      const res = await fetch(`/api/cf/sync?${params.toString()}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not sync Codeforces handle.");
      }
      setVerifiedAccount(data.profile, data.analytics);
    } catch (err) {
      setSyncError(
        err instanceof Error
          ? err.message
          : "Sync failed. Retaining cached telemetry."
      );
      setProfile((prev) => {
        const updated = { ...prev, lastSyncedAt: new Date().toISOString() };
        try {
          localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    } finally {
      setIsSyncing(false);
    }
  }, [
    isSyncing,
    profile.googleEmail,
    profile.handle,
    setVerifiedAccount,
    settings.targetRating,
    settings.timezone,
  ]);

  const dailyPromptLimit = Math.max(
    0,
    userCustomDailyLimit !== null
      ? userCustomDailyLimit
      : adminConfig.dailyPromptLimitPerUser || 20
  );

  // Live enforcement check against Supabase (runs on load + whenever tab regains focus)
  // Enforces admin Revoke Verification, Suspend, Delete, Force Re-Onboarding, Custom Limit & AI Disable immediately.
  useEffect(() => {
    if (!hydrated || !isDeviceLoggedIn || !profile.handle) return;
    let active = true;

    const checkAccountStatus = async () => {
      try {
        const res = await fetch(
          `/api/user/status?handle=${encodeURIComponent(profile.handle)}&tz=${encodeURIComponent(settings.timezone)}`,
          { cache: "no-store" }
        );
        if (!res.ok || !active) return;
        const st = (await res.json()) as {
          exists?: boolean;
          enforce?: boolean;
          isVerified?: boolean;
          suspended?: boolean;
          suspendedReason?: string;
          aiDisabled?: boolean;
          customDailyLimit?: number | null;
          promptsToday?: number;
          onboardingCompleted?: boolean;
          fullName?: string;
          googleEmail?: string;
          college?: string;
          background?: string;
        };
        if (!st.enforce || !active) return;

        // 1. Deleted user OR Revoked verification -> immediately sign out to /login
        if (!st.exists || st.isVerified === false) {
          setIsDeviceLoggedIn(false);
          setProfile(DEFAULT_PROFILE);
          setAnalytics(DEFAULT_ANALYTICS);
          setOnboardingStage("none");
          setAccountSuspended({ suspended: false, reason: "" });
          try {
            localStorage.removeItem(STORAGE_KEYS.PROFILE);
            localStorage.removeItem(STORAGE_KEYS.ANALYTICS);
            localStorage.removeItem(STORAGE_KEYS.DAILY_CHAT);
            localStorage.removeItem("monodot_onboarded_handles_v1");
          } catch {}
          return;
        }

        // 2. Suspension status
        setAccountSuspended({
          suspended: Boolean(st.suspended),
          reason: st.suspendedReason || "",
        });

        // 3. Per-user AI disable, custom daily quota override & server-synced promptsToday
        setAiDisabledForUser(Boolean(st.aiDisabled));
        setUserCustomDailyLimit(
          typeof st.customDailyLimit === "number" ? st.customDailyLimit : null
        );
        if (typeof st.promptsToday === "number") {
          setDailyPromptsUsed(st.promptsToday);
          try {
            const todayKey = getDateKeyForTimezone(settings.timezone);
            localStorage.setItem(
              `monodot_daily_prompts_v1:${profile.handle.trim().toLowerCase()}`,
              JSON.stringify({ dateKey: todayKey, count: st.promptsToday })
            );
          } catch {}
        }

        // 4. Force re-onboarding if admin reset onboardingCompleted to false
        if (st.onboardingCompleted === false) {
          setOnboardingStage("form");
        }

        // 5. Sync admin profile edits (fullName / email / college / background) down to local state
        setProfile((prev) => {
          const next: CFProfile = {
            ...prev,
            ...(st.fullName !== undefined ? { fullName: st.fullName } : {}),
            ...(st.googleEmail !== undefined
              ? { googleEmail: st.googleEmail }
              : {}),
            ...(st.college !== undefined ? { college: st.college } : {}),
            ...(st.background
              ? { background: st.background as CFProfile["background"] }
              : {}),
            monodotMeta: {
              joinedAt: prev.monodotMeta?.joinedAt ?? new Date().toISOString(),
              baselineRating: prev.monodotMeta?.baselineRating ?? prev.rating,
              baselineSolvedCount:
                prev.monodotMeta?.baselineSolvedCount ??
                analytics.totalSolvedCount,
              ...prev.monodotMeta,
              ...(typeof st.onboardingCompleted === "boolean"
                ? { onboardingCompleted: st.onboardingCompleted }
                : {}),
            },
          };
          try {
            localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(next));
          } catch {}
          return next;
        });
      } catch {}
    };

    void checkAccountStatus();

    const onFocus = () => {
      void checkAccountStatus();
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void checkAccountStatus();
      }
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      active = false;
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [hydrated, isDeviceLoggedIn, profile.handle, analytics.totalSolvedCount]);

  // Enforce mandatory onboarding form whenever a logged-in user has not completed their profile
  useEffect(() => {
    if (!hydrated || !isDeviceLoggedIn || !profile.handle) return;
    const hasCompletedOnboarding =
      Boolean(profile.monodotMeta?.onboardingCompleted) ||
      (Boolean(profile.fullName?.trim()) && Boolean(profile.googleEmail?.trim()));
    if (!hasCompletedOnboarding) {
      setOnboardingStage("form");
    }
  }, [
    hydrated,
    isDeviceLoggedIn,
    profile.handle,
    profile.fullName,
    profile.googleEmail,
    profile.monodotMeta?.onboardingCompleted,
  ]);

  // Sync per-user daily prompt usage from localStorage (resets cleanly at midnight in user's timezone)
  useEffect(() => {
    if (!hydrated) return;
    const todayKey = getDateKeyForTimezone(settings.timezone);
    const handleKey = (profile.handle || "guest").trim().toLowerCase();
    const storageKey = `monodot_daily_prompts_v1:${handleKey}`;
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as { dateKey?: string; count?: number };
        if (parsed.dateKey === todayKey && typeof parsed.count === "number") {
          const sessionUserCount =
            dailySession.dateKey === todayKey
              ? dailySession.messages.filter((m) => m.role === "user").length
              : 0;
          setDailyPromptsUsed(Math.max(parsed.count, sessionUserCount));
          return;
        }
      }
      const sessionUserCount =
        dailySession.dateKey === todayKey
          ? dailySession.messages.filter((m) => m.role === "user").length
          : 0;
      setDailyPromptsUsed(sessionUserCount);
    } catch {
      setDailyPromptsUsed(0);
    }
  }, [hydrated, profile.handle, settings.timezone, dailySession.dateKey, dailySession.messages]);

  const recordDailyPromptUsed = useCallback(() => {
    const todayKey = getDateKeyForTimezone(settings.timezone);
    const handleKey = (profile.handle || "guest").trim().toLowerCase();
    const storageKey = `monodot_daily_prompts_v1:${handleKey}`;
    setDailyPromptsUsed((prev) => {
      const next = prev + 1;
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({ dateKey: todayKey, count: next })
        );
      } catch {}
      return next;
    });
  }, [profile.handle, settings.timezone]);

  const appendMessages = useCallback(
    (msgs: ChatMessage[], newProblemIds: string[] = []) => {
      const todayKey = getDateKeyForTimezone(settings.timezone);
      setDailySession((prev) => {
        const base = prev.dateKey === todayKey ? prev.messages : [];
        const updated: DailyChatSession = {
          dateKey: todayKey,
          messages: [...base, ...msgs],
        };
        try {
          localStorage.setItem(
            STORAGE_KEYS.DAILY_CHAT,
            JSON.stringify(updated)
          );
        } catch {}
        return updated;
      });

      if (newProblemIds.length > 0) {
        setSeenProblemIds((prev) => {
          const merged = Array.from(new Set([...prev, ...newProblemIds]));
          try {
            localStorage.setItem(
              STORAGE_KEYS.SEEN_PROBLEMS,
              JSON.stringify(merged)
            );
          } catch {}
          return merged;
        });
      }
    },
    [settings.timezone]
  );

  const clearTodaysDesk = useCallback(() => {
    const todayKey = getDateKeyForTimezone(settings.timezone);
    const fresh: DailyChatSession = { dateKey: todayKey, messages: [] };
    setDailySession(fresh);
    try {
      localStorage.setItem(STORAGE_KEYS.DAILY_CHAT, JSON.stringify(fresh));
    } catch {}
  }, [settings.timezone]);

  const toggleResourceEnabled = useCallback((id: string) => {
    setCuratedResources((prev) => {
      const updated = prev.map((r) =>
        r.id === id ? { ...r, enabled: r.enabled === false ? true : false } : r
      );
      try {
        localStorage.setItem(STORAGE_KEYS.RESOURCES, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const addCuratedResource = useCallback(
    (res: Omit<StudyResource, "id" | "enabled">) => {
      setCuratedResources((prev) => {
        const created: StudyResource = {
          ...res,
          id: `custom-${Date.now()}`,
          enabled: true,
        };
        const updated = [created, ...prev];
        try {
          localStorage.setItem(STORAGE_KEYS.RESOURCES, JSON.stringify(updated));
        } catch {}
        return updated;
      });
    },
    []
  );

  const addFeaturedPrompt = useCallback((text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setFeaturedPrompts((prev) => {
      if (prev.includes(clean)) return prev;
      const updated = [...prev, clean];
      try {
        localStorage.setItem(STORAGE_KEYS.PROMPTS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const isBookmarked = useCallback(
    (problemId: string) =>
      bookmarks.some(
        (b) => b.problemId.toUpperCase() === problemId.trim().toUpperCase()
      ),
    [bookmarks]
  );

  const addBookmark = useCallback(
    (problem: Omit<BookmarkedProblem, "savedAt">) => {
      const cleanId = problem.problemId.trim().toUpperCase();
      if (!cleanId) return;
      setBookmarks((prev) => {
        if (prev.some((b) => b.problemId.toUpperCase() === cleanId)) {
          return prev;
        }
        const created: BookmarkedProblem = {
          ...problem,
          problemId: cleanId,
          savedAt: new Date().toISOString(),
        };
        const updated = [created, ...prev];
        try {
          localStorage.setItem("monodot_bookmarks_v1", JSON.stringify(updated));
        } catch {}
        return updated;
      });
    },
    []
  );

  const removeBookmark = useCallback((problemId: string) => {
    const cleanId = problemId.trim().toUpperCase();
    setBookmarks((prev) => {
      const updated = prev.filter(
        (b) => b.problemId.toUpperCase() !== cleanId
      );
      try {
        localStorage.setItem("monodot_bookmarks_v1", JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const toggleBookmark = useCallback(
    (problem: Omit<BookmarkedProblem, "savedAt">) => {
      const cleanId = problem.problemId.trim().toUpperCase();
      if (!cleanId) return;
      setBookmarks((prev) => {
        const exists = prev.some((b) => b.problemId.toUpperCase() === cleanId);
        const updated = exists
          ? prev.filter((b) => b.problemId.toUpperCase() !== cleanId)
          : [
              {
                ...problem,
                problemId: cleanId,
                savedAt: new Date().toISOString(),
              },
              ...prev,
            ];
        try {
          localStorage.setItem("monodot_bookmarks_v1", JSON.stringify(updated));
        } catch {}
        return updated;
      });
    },
    []
  );

  const updateBookmarkNote = useCallback((problemId: string, note: string) => {
    const cleanId = problemId.trim().toUpperCase();
    setBookmarks((prev) => {
      const updated = prev.map((b) =>
        b.problemId.toUpperCase() === cleanId ? { ...b, note } : b
      );
      try {
        localStorage.setItem("monodot_bookmarks_v1", JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const removeFeaturedPrompt = useCallback((text: string) => {
    setFeaturedPrompts((prev) => {
      const updated = prev.filter((p) => p !== text);
      try {
        localStorage.setItem(STORAGE_KEYS.PROMPTS, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const updateVerificationStatus = useCallback(
    (id: string, status: AdminVerificationLog["status"]) => {
      setVerificationLogs((prev) => {
        const updated = prev.map((v) => (v.id === id ? { ...v, status } : v));
        try {
          localStorage.setItem(
            STORAGE_KEYS.VERIFY_LOGS,
            JSON.stringify(updated)
          );
        } catch {}
        return updated;
      });
    },
    []
  );

  const updateUserRecord = useCallback(
    (id: string, patch: Partial<AdminVerificationLog>) => {
      setVerificationLogs((prev) => {
        const updated = prev.map((v) => (v.id === id ? { ...v, ...patch } : v));
        try {
          localStorage.setItem(
            STORAGE_KEYS.VERIFY_LOGS,
            JSON.stringify(updated)
          );
        } catch {}
        return updated;
      });
    },
    []
  );

  const deleteCuratedResource = useCallback((id: string) => {
    setCuratedResources((prev) => {
      const updated = prev.filter((r) => r.id !== id);
      try {
        localStorage.setItem(STORAGE_KEYS.RESOURCES, JSON.stringify(updated));
      } catch {}
      return updated;
    });
  }, []);

  const reorderFeaturedPrompt = useCallback(
    (index: number, direction: "up" | "down") => {
      setFeaturedPrompts((prev) => {
        const target = direction === "up" ? index - 1 : index + 1;
        if (target < 0 || target >= prev.length) return prev;
        const copy = [...prev];
        const [item] = copy.splice(index, 1);
        copy.splice(target, 0, item);
        try {
          localStorage.setItem(STORAGE_KEYS.PROMPTS, JSON.stringify(copy));
        } catch {}
        return copy;
      });
    },
    []
  );

  // Load live persisted AdminConfig (feature flags, global banner, AI limits) from Supabase
  useEffect(() => {
    if (!hydrated) return;
    let active = true;
    fetch("/api/admin/config", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!active || !data?.config) return;
        const incoming = data.config as Partial<AdminConfig>;
        setAdminConfig((prev) => {
          const cleaned: Partial<AdminConfig> = {};
          for (const [k, v] of Object.entries(incoming)) {
            if (v !== undefined) {
              (cleaned as Record<string, unknown>)[k] = v;
            }
          }
          return { ...prev, ...cleaned };
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [hydrated]);

  const updateAdminConfig = useCallback((patch: Partial<AdminConfig>) => {
    setAdminConfig((prev) => {
      const updated = { ...prev, ...patch };
      try {
        localStorage.setItem("monodot_admin_config_v1", JSON.stringify(updated));
      } catch {}
      return updated;
    });
    void fetch("/api/admin/config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ config: patch }),
    }).catch(() => {});
  }, []);

  const appendAuditLog = useCallback(
    (entry: Omit<AdminAuditEntry, "id" | "timestamp">) => {
      const nowLabel = new Date().toLocaleTimeString([], {
        hour: "2-digit",
        minute: "2-digit",
      });
      const created: AdminAuditEntry = {
        ...entry,
        id: `aud-${Date.now()}`,
        timestamp: nowLabel,
      };
      setAdminAuditLogs((prev) => {
        const updated = [created, ...prev].slice(0, 50);
        try {
          localStorage.setItem("monodot_admin_audit_v1", JSON.stringify(updated));
        } catch {}
        return updated;
      });
    },
    []
  );

  const submitSupportTicket = useCallback(
    (
      ticket: Omit<SupportTicket, "id" | "code" | "status" | "createdAt">
    ): SupportTicket => {
      const num = Math.floor(1000 + (Date.now() % 9000));
      const created: SupportTicket = {
        ...ticket,
        id: `tkt-${Date.now()}`,
        code: `MD-${num}`,
        status: "open",
        createdAt: new Date().toLocaleString([], {
          month: "short",
          day: "numeric",
          hour: "2-digit",
          minute: "2-digit",
        }),
      };
      setSupportTickets((prev) => {
        const updated = [created, ...prev];
        try {
          localStorage.setItem("monodot_tickets_v1", JSON.stringify(updated));
        } catch {}
        return updated;
      });
      // Persist to Supabase Postgres in background
      fetch("/api/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: created.code,
          category: created.category,
          subject: created.subject,
          description: created.description,
          pagePath: created.pagePath,
          handle: created.handle,
          email: created.email,
        }),
      }).catch(() => {});
      return created;
    },
    []
  );

  const updateSupportTicket = useCallback(
    (
      id: string,
      patch: Partial<Pick<SupportTicket, "status" | "adminNote">>
    ) => {
      let targetCode: string | undefined;
      setSupportTickets((prev) => {
        const found = prev.find((t) => t.id === id);
        targetCode = found?.code;
        const updated = prev.map((t) => (t.id === id ? { ...t, ...patch } : t));
        try {
          localStorage.setItem("monodot_tickets_v1", JSON.stringify(updated));
        } catch {}
        return updated;
      });
      if (targetCode) {
        fetch("/api/tickets", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ code: targetCode, ...patch }),
        }).catch(() => {});
      }
    },
    []
  );

  const deleteSupportTicket = useCallback((id: string) => {
    let targetCode: string | undefined;
    setSupportTickets((prev) => {
      const found = prev.find((t) => t.id === id);
      targetCode = found?.code;
      const updated = prev.filter((t) => t.id !== id);
      try {
        localStorage.setItem("monodot_tickets_v1", JSON.stringify(updated));
      } catch {}
      return updated;
    });
    if (targetCode) {
      fetch(`/api/tickets?code=${encodeURIComponent(targetCode)}`, {
        method: "DELETE",
      }).catch(() => {});
    }
  }, []);

  const saveOnboardingProfile = useCallback(
    (details: {
      fullName: string;
      age?: number;
      email: string;
      background: NonNullable<CFProfile["background"]>;
      college?: string;
      targetRating: number;
      targetRankLabel: string;
      dailyProblemGoal: number;
      preferredLanguage: UserSettings["preferredLanguage"];
    }) => {
      const cleanCollege = details.college?.trim() || undefined;
      setProfile((prev) => {
        const updated: CFProfile = {
          ...prev,
          fullName: details.fullName.trim(),
          age: details.age,
          googleEmail: details.email.trim() || prev.googleEmail,
          background: details.background,
          college: cleanCollege ?? prev.college,
          monodotMeta: {
            joinedAt: prev.monodotMeta?.joinedAt ?? new Date().toISOString(),
            baselineRating: prev.monodotMeta?.baselineRating ?? prev.rating,
            baselineSolvedCount:
              prev.monodotMeta?.baselineSolvedCount ??
              analytics.totalSolvedCount,
            college: cleanCollege ?? prev.monodotMeta?.college ?? "",
            background: details.background,
            onboardingCompleted: true,
            onboardedAt: new Date().toISOString(),
          },
        };
        try {
          localStorage.setItem(STORAGE_KEYS.PROFILE, JSON.stringify(updated));
        } catch {}
        return updated;
      });

      // Persist onboarding completion & campus to Postgres (non-blocking)
      if (profile.handle && profile.handle !== "monodot_demo") {
        void fetch("/api/telemetry/onboarding", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            handle: profile.handle,
            fullName: details.fullName.trim(),
            age: details.age,
            email: details.email.trim(),
            college: cleanCollege ?? "",
            background: details.background,
            targetRating: details.targetRating,
            dailyProblemGoal: details.dailyProblemGoal,
          }),
        }).catch(() => {});
      }

      updateSettings({
        targetRating: details.targetRating,
        targetRankLabel: details.targetRankLabel,
        dailyProblemGoal: details.dailyProblemGoal,
        preferredLanguage: details.preferredLanguage,
      });

      setVerificationLogs((prev) => {
        const updated = prev.map((v) =>
          v.handle.toLowerCase() === profile.handle.toLowerCase()
            ? {
                ...v,
                email: details.email.trim() || v.email,
                adminNotes: `${details.fullName.trim()}${
                  details.age ? ` (Age ${details.age})` : ""
                } · ${details.background}`,
              }
            : v
        );
        try {
          localStorage.setItem(
            STORAGE_KEYS.VERIFY_LOGS,
            JSON.stringify(updated)
          );
        } catch {}
        return updated;
      });

      // Mark handle as onboarded and close the welcome form
      const normalized = profile.handle.trim().toLowerCase();
      if (normalized && !onboardedHandlesRef.current.includes(normalized)) {
        const merged = [...onboardedHandlesRef.current, normalized];
        onboardedHandlesRef.current = merged;
        setOnboardedHandles(merged);
        try {
          localStorage.setItem(
            "monodot_onboarded_handles_v1",
            JSON.stringify(merged)
          );
        } catch {}
      }
      setOnboardingStage("none");
    },
    [profile.handle, updateSettings]
  );

  const dismissOnboarding = useCallback(() => {
    const normalized = profile.handle.trim().toLowerCase();
    if (normalized && !onboardedHandlesRef.current.includes(normalized)) {
      const merged = [...onboardedHandlesRef.current, normalized];
      onboardedHandlesRef.current = merged;
      setOnboardedHandles(merged);
      try {
        localStorage.setItem(
          "monodot_onboarded_handles_v1",
          JSON.stringify(merged)
        );
      } catch {}
    }
    setOnboardingStage("none");
  }, [profile.handle]);

  const signOutDevice = useCallback(() => {
    const prevHandle = profile.handle.trim().toLowerCase();
    setIsDeviceLoggedIn(false);
    setProfile(DEFAULT_PROFILE);
    setAnalytics(DEFAULT_ANALYTICS);
    setOnboardingStage("none");
    setAccountSuspended({ suspended: false, reason: "" });
    setDailyPromptsUsed(0);
    onboardedHandlesRef.current = [];
    setOnboardedHandles([]);
    void fetch("/api/user/logout", { method: "POST" }).catch(() => {});
    try {
      localStorage.removeItem(STORAGE_KEYS.PROFILE);
      localStorage.removeItem(STORAGE_KEYS.ANALYTICS);
      localStorage.removeItem(STORAGE_KEYS.DAILY_CHAT);
      localStorage.removeItem("monodot_onboarded_handles_v1");
      if (prevHandle) {
        localStorage.removeItem(`monodot_daily_prompts_v1:${prevHandle}`);
      }
    } catch {}
  }, [profile.handle]);

  const value = useMemo(
    () => ({
      hydrated,
      profile,
      analytics,
      settings,
      dailySession,
      dailyPromptsUsed,
      dailyPromptLimit,
      recordDailyPromptUsed,
      seenProblemIds,
      bookmarks,
      curatedResources,
      featuredPrompts,
      verificationLogs,
      adminConfig,
      adminAuditLogs,
      supportTickets,
      isDeviceLoggedIn,
      accountSuspended,
      aiDisabledForUser,
      onboardingStage,
      isSyncing,
      syncError,
      timeRemainingLabel,
      draftPrompt,
      setDraftPrompt,
      sidebarCollapsed,
      setSidebarCollapsed,
      sidebarWidth,
      setSidebarWidth,
      isBookmarked,
      toggleBookmark,
      addBookmark,
      removeBookmark,
      updateBookmarkNote,
      updateSettings,
      setVerifiedAccount,
      syncCodeforcesNow,
      appendMessages,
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
      submitSupportTicket,
      updateSupportTicket,
      deleteSupportTicket,
      saveOnboardingProfile,
      dismissOnboarding,
      signOutDevice,
    }),
    [
      hydrated,
      profile,
      analytics,
      settings,
      dailySession,
      dailyPromptsUsed,
      dailyPromptLimit,
      recordDailyPromptUsed,
      seenProblemIds,
      bookmarks,
      curatedResources,
      featuredPrompts,
      verificationLogs,
      adminConfig,
      adminAuditLogs,
      supportTickets,
      isDeviceLoggedIn,
      accountSuspended,
      aiDisabledForUser,
      onboardingStage,
      isSyncing,
      syncError,
      timeRemainingLabel,
      draftPrompt,
      sidebarCollapsed,
      setSidebarCollapsed,
      sidebarWidth,
      setSidebarWidth,
      isBookmarked,
      toggleBookmark,
      addBookmark,
      removeBookmark,
      updateBookmarkNote,
      updateSettings,
      setVerifiedAccount,
      syncCodeforcesNow,
      appendMessages,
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
      submitSupportTicket,
      updateSupportTicket,
      deleteSupportTicket,
      saveOnboardingProfile,
      dismissOnboarding,
      signOutDevice,
    ]
  );

  return (
    <MonodotContext.Provider value={value}>{children}</MonodotContext.Provider>
  );
}

export function useMonodot() {
  const ctx = useContext(MonodotContext);
  if (!ctx) {
    throw new Error("useMonodot must be used within MonodotProvider");
  }
  return ctx;
}
