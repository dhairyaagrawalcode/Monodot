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
  handle: "monodot_demo",
  rating: 1380,
  maxRating: 1415,
  rank: "Pupil",
  maxRank: "Specialist",
  isVerified: true,
  googleEmail: "",
  lastSyncedAt: "2026-12-08T15:30:00.000Z",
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
  solvedTodayCount: 1,
  totalSolvedCount: 284,
  solvedProblemIds: ["1985E", "1992A", "1992B", "4A", "230A"],
  solvedSubmissions: [
    {
      submissionId: 301001,
      problemId: "1992B",
      contestId: 1992,
      index: "B",
      name: "Angry Monk",
      rating: 1000,
      tags: ["greedy", "sortings"],
      language: "C++20 (GCC 13-64)",
      runtimeMs: 46,
      memoryKb: 2048,
      submittedAt: 1797150000,
      problemUrl: "https://codeforces.com/contest/1992/problem/B",
      submissionUrl: "https://codeforces.com/contest/1992/submission/301001",
    },
    {
      submissionId: 300988,
      problemId: "230A",
      contestId: 230,
      index: "A",
      name: "Dragons",
      rating: 1000,
      tags: ["greedy", "sortings"],
      language: "C++20 (GCC 13-64)",
      runtimeMs: 62,
      memoryKb: 1024,
      submittedAt: 1797060000,
      problemUrl: "https://codeforces.com/contest/230/problem/A",
      submissionUrl: "https://codeforces.com/contest/230/submission/300988",
    },
    {
      submissionId: 300942,
      problemId: "4A",
      contestId: 4,
      index: "A",
      name: "Watermelon",
      rating: 800,
      tags: ["brute force", "math"],
      language: "C++20 (GCC 13-64)",
      runtimeMs: 30,
      memoryKb: 0,
      submittedAt: 1796970000,
      problemUrl: "https://codeforces.com/contest/4/problem/A",
      submissionUrl: "https://codeforces.com/contest/4/submission/300942",
    },
  ],
  attemptedProblemMap: { "1979C": 1, "1992C": 3 },
  last5AvgPerf: 1468,
  momentumDelta: 88,
  contests: [
    {
      contestId: 1992,
      contestName: "Codeforces Round #992 (Div. 2)",
      rank: 1842,
      oldRating: 1356,
      newRating: 1380,
      ratingDelta: 24,
      estimatedPerformance: 1468,
      ratingUpdateTimeSeconds: 1796550000,
      problems: [
        {
          index: "A",
          name: "Only Pluses",
          contestId: 1992,
          rating: 800,
          tags: ["brute force", "math"],
          status: "AC",
          solveTimeFormatted: "07:12",
          solveTimeMinutes: 7,
          wrongAttempts: 0,
        },
        {
          index: "B",
          name: "Angry Monk",
          contestId: 1992,
          rating: 1000,
          tags: ["greedy", "sortings"],
          status: "AC",
          solveTimeFormatted: "21:40",
          solveTimeMinutes: 22,
          wrongAttempts: 1,
        },
        {
          index: "C",
          name: "Bitmask Invariants & Parity",
          contestId: 1992,
          rating: 1400,
          tags: ["bitmasks", "greedy"],
          status: "FAILED",
          wrongAttempts: 3,
        },
        {
          index: "D",
          name: "Test of Love (Tree DP)",
          contestId: 1992,
          rating: 1600,
          tags: ["dp", "trees"],
          status: "UPSOLVE",
          wrongAttempts: 0,
        },
        {
          index: "E",
          name: "Novice's Mistake",
          contestId: 1992,
          rating: 2100,
          tags: ["brute force", "strings"],
          status: "UNATTEMPTED",
          wrongAttempts: 0,
        },
      ],
      weakTopics: [
        {
          topic: "Bitmask Greedy & XOR Invariants",
          tagKey: "bitmasks",
          accuracy: 44,
          solved: 9,
          attempted: 20,
          note: "Repeated off-by-one bit shifts on parity-constrained constructive arrays.",
        },
        {
          topic: "Tree DP & Rerooting",
          tagKey: "trees",
          accuracy: 48,
          solved: 11,
          attempted: 23,
          note: "Subtree state transitions stall when parent-child contribution must be inverted.",
        },
      ],
    },
    {
      contestId: 1990,
      contestName: "Codeforces Round #990 (Div. 2)",
      rank: 2410,
      oldRating: 1348,
      newRating: 1356,
      ratingDelta: 8,
      estimatedPerformance: 1410,
      ratingUpdateTimeSeconds: 1795950000,
      problems: [
        { index: "A", name: "Submission Bait", contestId: 1990, rating: 800, tags: ["greedy"], status: "AC", solveTimeFormatted: "05:44", solveTimeMinutes: 6, wrongAttempts: 0 },
        { index: "B", name: "Array Craft", contestId: 1990, rating: 1200, tags: ["constructive algorithms"], status: "AC", solveTimeFormatted: "18:15", solveTimeMinutes: 18, wrongAttempts: 0 },
        { index: "C", name: "Mad MAD Sum", contestId: 1990, rating: 1500, tags: ["greedy"], status: "FAILED", wrongAttempts: 2 },
        { index: "D", name: "Grid Puzzle", contestId: 1990, rating: 1800, tags: ["dp"], status: "UPSOLVE", wrongAttempts: 0 },
      ],
      weakTopics: [
        {
          topic: "DP & Grid State Reduction",
          tagKey: "dp",
          accuracy: 52,
          solved: 26,
          attempted: 50,
          note: "Grid state reduction requires tracking only 2x2 bitmask parity.",
        },
      ],
    },
    {
      contestId: 1985,
      contestName: "Codeforces Round #985 (Div. 4)",
      rank: 1520,
      oldRating: 1295,
      newRating: 1348,
      ratingDelta: 53,
      estimatedPerformance: 1510,
      ratingUpdateTimeSeconds: 1795150000,
      problems: [
        { index: "A", name: "Creating Words", contestId: 1985, rating: 800, tags: ["strings"], status: "AC", solveTimeFormatted: "02:10", solveTimeMinutes: 2, wrongAttempts: 0 },
        { index: "B", name: "Maximum Multiple Sum", contestId: 1985, rating: 800, tags: ["math"], status: "AC", solveTimeFormatted: "06:30", solveTimeMinutes: 6, wrongAttempts: 0 },
        { index: "C", name: "Good Prefixes", contestId: 1985, rating: 1000, tags: ["greedy"], status: "AC", solveTimeFormatted: "14:22", solveTimeMinutes: 14, wrongAttempts: 0 },
        { index: "E", name: "Secret Box", contestId: 1985, rating: 1300, tags: ["math"], status: "AC", solveTimeFormatted: "41:18", solveTimeMinutes: 41, wrongAttempts: 1 },
      ],
      weakTopics: [
        {
          topic: "Binary Search Monotonic Predicates",
          tagKey: "binary search",
          accuracy: 79,
          solved: 31,
          attempted: 39,
          note: "Guard 64-bit multiplication overflow inside monotonic predicate checks.",
        },
      ],
    },
  ],
  tagStats: [
    { tag: "dp", displayName: "DP", solved: 26, attempted: 50, accuracy: 52, maxRating: 1400, avgRating: 1210, isWeak: true },
    { tag: "trees", displayName: "Trees", solved: 11, attempted: 23, accuracy: 48, maxRating: 1300, avgRating: 1180, isWeak: true },
    { tag: "graphs", displayName: "Graphs", solved: 22, attempted: 36, accuracy: 61, maxRating: 1400, avgRating: 1240, isWeak: false },
    { tag: "greedy", displayName: "Greedy", solved: 84, attempted: 113, accuracy: 74, maxRating: 1500, avgRating: 1190, isWeak: false },
    { tag: "binary search", displayName: "Binary Search", solved: 31, attempted: 39, accuracy: 79, maxRating: 1500, avgRating: 1280, isWeak: false },
    { tag: "bitmasks", displayName: "Bitmasks", solved: 9, attempted: 20, accuracy: 44, maxRating: 1300, avgRating: 1150, isWeak: true },
    { tag: "number theory", displayName: "Number Theory", solved: 29, attempted: 44, accuracy: 66, maxRating: 1400, avgRating: 1200, isWeak: false },
    { tag: "two pointers", displayName: "Two Pointers", solved: 24, attempted: 34, accuracy: 71, maxRating: 1400, avgRating: 1220, isWeak: false },
  ],
  speedByIndex: [
    { index: "A", avgMinutes: 6, solvedCount: 28 },
    { index: "B", avgMinutes: 19, solvedCount: 24 },
    { index: "C", avgMinutes: 49, solvedCount: 12 },
    { index: "D", avgMinutes: 76, solvedCount: 4 },
    { index: "E", avgMinutes: 102, solvedCount: 1 },
  ],
  verdicts: {
    ac: 312,
    wa: 168,
    tle: 39,
    rte: 14,
    mle: 4,
    other: 6,
    earlyWaCount: 61,
    estimatedPenaltyLoss: 64,
  },
  ratingBuckets: [
    { rating: 800, count: 68 },
    { rating: 900, count: 52 },
    { rating: 1000, count: 47 },
    { rating: 1100, count: 41 },
    { rating: 1200, count: 36 },
    { rating: 1300, count: 24 },
    { rating: 1400, count: 12 },
    { rating: 1500, count: 4 },
    { rating: 1600, count: 0 },
  ],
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
  seenProblemIds: string[];
  bookmarks: BookmarkedProblem[];
  curatedResources: StudyResource[];
  featuredPrompts: string[];
  verificationLogs: AdminVerificationLog[];
  adminConfig: AdminConfig;
  adminAuditLogs: AdminAuditEntry[];
  supportTickets: SupportTicket[];
  isDeviceLoggedIn: boolean;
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
  const [onboardedHandles, setOnboardedHandles] = useState<string[]>([
    "monodot_demo",
  ]);
  const onboardedHandlesRef = useRef<string[]>(["monodot_demo"]);
  const [onboardingStage, setOnboardingStage] = useState<"none" | "form">(
    "none"
  );
  const [isDeviceLoggedIn, setIsDeviceLoggedIn] = useState(false);
  const [dailySession, setDailySession] = useState<DailyChatSession>({
    dateKey: "",
    messages: [],
  });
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
      const isNewHandle =
        normalizedHandle.length > 0 &&
        !onboardedHandlesRef.current.includes(normalizedHandle);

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
      if (isNewHandle) {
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

  const updateAdminConfig = useCallback((patch: Partial<AdminConfig>) => {
    setAdminConfig((prev) => {
      const updated = { ...prev, ...patch };
      try {
        localStorage.setItem("monodot_admin_config_v1", JSON.stringify(updated));
      } catch {}
      return updated;
    });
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
    setIsDeviceLoggedIn(false);
    setProfile(DEFAULT_PROFILE);
    setAnalytics(DEFAULT_ANALYTICS);
    setOnboardingStage("none");
    try {
      localStorage.removeItem(STORAGE_KEYS.PROFILE);
      localStorage.removeItem(STORAGE_KEYS.ANALYTICS);
      localStorage.removeItem(STORAGE_KEYS.DAILY_CHAT);
    } catch {}
  }, []);

  const value = useMemo(
    () => ({
      hydrated,
      profile,
      analytics,
      settings,
      dailySession,
      seenProblemIds,
      bookmarks,
      curatedResources,
      featuredPrompts,
      verificationLogs,
      adminConfig,
      adminAuditLogs,
      supportTickets,
      isDeviceLoggedIn,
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
      seenProblemIds,
      bookmarks,
      curatedResources,
      featuredPrompts,
      verificationLogs,
      adminConfig,
      adminAuditLogs,
      supportTickets,
      isDeviceLoggedIn,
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
