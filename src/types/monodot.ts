export type LearningFormat = "video" | "balanced" | "docs";
export type PreferredLanguage = "C++20" | "Python 3" | "Java" | "Rust";

export interface UserSettings {
  targetRating: number;
  targetRankLabel: string;
  dailyProblemGoal: number;
  spoilerShield: boolean;
  learningFormat: LearningFormat;
  preferredLanguage: PreferredLanguage;
  timezone: string;
}

export interface CFProfile {
  handle: string;
  rating: number;
  maxRating: number;
  rank: string;
  maxRank: string;
  avatar?: string;
  firstName?: string;
  organization?: string;
  isVerified: boolean;
  googleEmail: string;
  lastSyncedAt: string;
  fullName?: string;
  age?: number;
  background?: "School Student" | "College Student" | "Working / Self-Taught";
  college?: string;
  monodotMeta?: {
    joinedAt: string;
    baselineRating: number;
    baselineSolvedCount: number;
    college?: string;
    background?: string;
    onboardingCompleted?: boolean;
    onboardedAt?: string;
  };
}

export interface ContestProblemSlot {
  index: string;
  name: string;
  contestId: number;
  rating?: number;
  tags: string[];
  status: "AC" | "FAILED" | "UPSOLVE" | "UNATTEMPTED";
  solveTimeFormatted?: string;
  solveTimeMinutes?: number;
  wrongAttempts: number;
}

export interface ContestSummary {
  contestId: number;
  contestName: string;
  rank: number;
  oldRating: number;
  newRating: number;
  ratingDelta: number;
  estimatedPerformance: number;
  ratingUpdateTimeSeconds: number;
  problems: ContestProblemSlot[];
  weakTopics: {
    topic: string;
    tagKey: string;
    accuracy: number;
    solved: number;
    attempted: number;
    note: string;
  }[];
}

export interface TagStat {
  tag: string;
  displayName: string;
  solved: number;
  attempted: number;
  accuracy: number;
  maxRating: number;
  avgRating: number;
  isWeak: boolean;
}

export interface IndexSpeedStat {
  index: string;
  avgMinutes: number;
  solvedCount: number;
}

export interface VerdictBreakdown {
  ac: number;
  wa: number;
  tle: number;
  rte: number;
  mle: number;
  other: number;
  earlyWaCount: number;
  estimatedPenaltyLoss: number;
}

export interface RatingBucket {
  rating: number;
  count: number;
}

export interface SolvedSubmission {
  submissionId: number;
  problemId: string;
  contestId: number;
  index: string;
  name: string;
  rating?: number;
  tags: string[];
  language: string;
  runtimeMs: number;
  memoryKb: number;
  submittedAt: number; // unix epoch seconds
  problemUrl: string;
  submissionUrl: string;
}

export interface CFAnalyticsData {
  solvedTodayCount: number;
  totalSolvedCount: number;
  solvedProblemIds: string[];
  solvedSubmissions?: SolvedSubmission[];
  attemptedProblemMap: Record<string, number>;
  last5AvgPerf: number;
  momentumDelta: number;
  contests: ContestSummary[];
  tagStats: TagStat[];
  speedByIndex: IndexSpeedStat[];
  verdicts: VerdictBreakdown;
  ratingBuckets: RatingBucket[];
  activityByDay: Record<string, number>;
  solvedByDay?: Record<string, number>;
}

export interface StudyResource {
  id: string;
  source: "CP-Algorithms" | "USACO Guide" | "YouTube" | "CF Edu" | "Codeforces Blog";
  kind: "article" | "video";
  title: string;
  durationLabel: string;
  url: string;
  tag: string;
  whyForYou?: string;
  isDynamic?: boolean;
  enabled?: boolean;
}

export interface RecommendedProblem {
  problemId: string;
  contestId: number;
  index: string;
  name: string;
  rating: number;
  tags: string[];
  url: string;
  whyRecommended?: string;
  isContestUpsolve?: boolean;
}

export interface ChatCodeBlock {
  title?: string;
  language: string;
  code: string;
  complexity?: string;
}

export interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
  guidingQuestion?: string;
  contextLabel?: string;
  codeBlock?: ChatCodeBlock;
  resources?: StudyResource[];
  problems?: RecommendedProblem[];
  createdAt: string;
}

export interface DailyChatSession {
  dateKey: string;
  messages: ChatMessage[];
}

export interface AdminVerificationLog {
  id: string;
  handle: string;
  email: string;
  ratingLabel: string;
  status: "Verified" | "Pending Token";
  timestampLabel: string;
  suspended?: boolean;
  promptsToday?: number;
  dailyLimit?: number;
  adminNotes?: string;
  joinedLabel?: string;
}

export interface AdminConfig {
  // AI Coach Policy & Rate Limits
  aiModel: "gemini-3.5-flash-lite" | "gemini-3.5-flash";
  aiTemperature: number;
  maxProblemsPerReply: number;
  dailyPromptLimitPerUser: number;
  strictCfOnlyGuardrail: boolean;
  nonSpoilerHintMode: boolean;
  autoExcludeSolvedAndSeen: boolean;
  systemPromptPolicy: string;
  // Global Announcement Banner
  announcementEnabled: boolean;
  announcementText: string;
  announcementTone: "info" | "success" | "warning";
  // Platform Feature Flags
  maintenanceMode: boolean;
  allowNewSignups: boolean;
  allowLocalQuickSync: boolean;
  enableBookmarks: boolean;
  enableHintTimerDrawer: boolean;
  defaultResetTimezone: string;
}

export interface AdminAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  category: "user" | "ai" | "library" | "preset" | "flag" | "system";
  action: string;
  detail: string;
}

export interface BookmarkedProblem {
  problemId: string;
  name: string;
  rating?: number;
  tags: string[];
  url: string;
  note?: string;
  savedAt: string;
}

export type SupportTicketCategory = "bug" | "feature" | "sync" | "other";
export type SupportTicketStatus = "open" | "in_progress" | "resolved";

export interface SupportTicket {
  id: string;
  code: string; // e.g. MD-1042
  category: SupportTicketCategory;
  subject: string;
  description: string;
  pagePath: string;
  handle: string;
  email: string;
  status: SupportTicketStatus;
  createdAt: string;
  adminNote?: string;
}
