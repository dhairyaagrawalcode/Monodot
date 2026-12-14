import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdmin,
  isRequestAdminAuthorized,
} from "@/lib/supabase/server";
import { CFAnalyticsData, CFProfile } from "@/types/monodot";

function formatShortDay(date: Date): string {
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });
}

function toIsoDay(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function safeParseJson(str: string): Record<string, unknown> | null {
  if (!str || !str.startsWith("{")) return null;
  try {
    return JSON.parse(str) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function GET(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { connected: false, error: "Supabase not configured." },
      { status: 503 }
    );
  }

  const startedAt = Date.now();
  const thirtyDaysAgoIso = new Date(
    Date.now() - 30 * 24 * 60 * 60 * 1000
  ).toISOString();

  const [cacheRes, ticketsRes, eventsRes] = await Promise.all([
    supabase
      .from("cf_sync_cache")
      .select("cf_handle, profile_json, analytics_json, synced_at")
      .order("synced_at", { ascending: false })
      .limit(500),
    supabase
      .from("support_tickets")
      .select(
        "id, code, category, subject, description, page_path, cf_handle, email, status, admin_note, created_at"
      )
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("admin_audit_logs")
      .select("id, actor_email, category, action, detail, created_at")
      .gte("created_at", thirtyDaysAgoIso)
      .order("created_at", { ascending: false })
      .limit(1000),
  ]);

  const dbLatencyMs = Date.now() - startedAt;

  if (cacheRes.error || ticketsRes.error || eventsRes.error) {
    return NextResponse.json(
      {
        connected: false,
        dbLatencyMs,
        error:
          cacheRes.error?.message ||
          ticketsRes.error?.message ||
          eventsRes.error?.message,
      },
      { status: 500 }
    );
  }

  const now = Date.now();
  const oneDayMs = 24 * 60 * 60 * 1000;
  const sevenDaysMs = 7 * oneDayMs;
  const thirtyDaysMs = 30 * oneDayMs;

  const events = eventsRes.data ?? [];
  const cachedRows = cacheRes.data ?? [];
  const ticketRows = ticketsRes.data ?? [];

  // Count prompts today per handle from real ai_prompt events
  const todayIso = toIsoDay(new Date());
  const promptsTodayByHandle = new Map<string, number>();
  const activeDaysByHandle = new Map<string, Set<string>>();
  const promptedHandles = new Set<string>();
  const optimizerHandles = new Set<string>();
  const onboardedEventHandles = new Set<string>();

  const dauActors = new Set<string>();
  const wauActors = new Set<string>();
  const mauActors = new Set<string>();

  let totalPrompts30d = 0;
  let promptsTodayTotal = 0;
  let coachPrompts30d = 0;
  let optimizerRuns30d = 0;
  let geminiLivePrompts = 0;
  let totalAiLatencyMs = 0;
  let aiLatencySamples = 0;

  let totalSyncs30d = 0;
  let cacheHitSyncs = 0;

  const topicCounts = new Map<string, number>();

  // Prepare last 7 calendar days buckets
  const dailyMap = new Map<
    string,
    {
      dateKey: string;
      day: string;
      prompts: number;
      syncs: number;
      latencySum: number;
      latencyCount: number;
      activeSet: Set<string>;
    }
  >();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now - i * oneDayMs);
    const key = toIsoDay(d);
    dailyMap.set(key, {
      dateKey: key,
      day: formatShortDay(d),
      prompts: 0,
      syncs: 0,
      latencySum: 0,
      latencyCount: 0,
      activeSet: new Set(),
    });
  }

  for (const ev of events) {
    const evTime = new Date(ev.created_at).getTime();
    const ageMs = now - evTime;
    const evDay = ev.created_at.slice(0, 10);
    const actorKey = (ev.actor_email || "").toLowerCase().trim();
    const isUserEvent =
      ev.category === "ai_prompt" ||
      ev.category === "cf_sync" ||
      ev.category === "onboarding";

    if (isUserEvent && actorKey && actorKey !== "admin") {
      if (ageMs <= thirtyDaysMs) mauActors.add(actorKey);
      if (ageMs <= sevenDaysMs) wauActors.add(actorKey);
      if (ageMs <= oneDayMs) dauActors.add(actorKey);
      let daySet = activeDaysByHandle.get(actorKey);
      if (!daySet) {
        daySet = new Set<string>();
        activeDaysByHandle.set(actorKey, daySet);
      }
      daySet.add(evDay);
    }

    if (ev.category === "onboarding" && actorKey) {
      onboardedEventHandles.add(actorKey);
    }

    const bucket = dailyMap.get(evDay);
    const parsed = safeParseJson(ev.detail);

    if (ev.category === "ai_prompt" || ev.category === "optimize") {
      totalPrompts30d++;
      if (ev.action === "optimize_code") {
        optimizerRuns30d++;
        if (actorKey) optimizerHandles.add(actorKey);
      } else {
        coachPrompts30d++;
      }
      if (actorKey) promptedHandles.add(actorKey);
      if (evDay === todayIso) {
        promptsTodayTotal++;
        if (actorKey) {
          promptsTodayByHandle.set(
            actorKey,
            (promptsTodayByHandle.get(actorKey) ?? 0) + 1
          );
        }
      }
      if (parsed) {
        if (typeof parsed.engine === "string" && parsed.engine !== "fallback") {
          geminiLivePrompts++;
        }
        if (typeof parsed.latencyMs === "number" && parsed.latencyMs > 0) {
          totalAiLatencyMs += parsed.latencyMs;
          aiLatencySamples++;
          if (bucket) {
            bucket.latencySum += parsed.latencyMs;
            bucket.latencyCount++;
          }
        }
        if (typeof parsed.topic === "string" && parsed.topic) {
          topicCounts.set(
            parsed.topic,
            (topicCounts.get(parsed.topic) ?? 0) + 1
          );
        }
      }
      if (bucket) {
        bucket.prompts++;
        if (actorKey) bucket.activeSet.add(actorKey);
      }
    } else if (ev.category === "cf_sync") {
      totalSyncs30d++;
      if (ev.action === "cache_hit") cacheHitSyncs++;
      if (bucket) {
        bucket.syncs++;
        if (actorKey) bucket.activeSet.add(actorKey);
      }
    }
  }

  // Also include recently synced handles from cf_sync_cache in DAU/WAU/MAU + Investor lifecycle
  let totalSolvedAcrossUsers = 0;
  let postJoinSolvesTotal = 0;
  let momentumSum = 0;
  let momentumCount = 0;
  let ratingSum = 0;
  let ratingGainSum = 0;
  let ratingGainEligible = 0;
  let improvedRatingUsers = 0;

  let onboardedUsersCount = 0;
  let promptedUsersCount = 0;
  let postJoinSolversCount = 0;
  let habitUsersCount = 0;
  let newUsersThis7d = 0;
  let newUsersPrev7d = 0;

  let d1Eligible = 0;
  let d1Retained = 0;
  let d7Eligible = 0;
  let d7Retained = 0;
  let d30Eligible = 0;
  let d30Retained = 0;

  const campusMap = new Map<
    string,
    { users: number; postJoinSolves: number; ratingSum: number; ratedCount: number }
  >();

  // Prepare last 4 weekly cohorts (Week 0 = oldest, Week 3 = this week)
  const weeklyCohorts: {
    startMs: number;
    endMs: number;
    weekLabel: string;
    cohortSize: number;
    d1Elig: number;
    d1Ret: number;
    d7Elig: number;
    d7Ret: number;
    d30Elig: number;
    d30Ret: number;
  }[] = [];
  for (let w = 3; w >= 0; w--) {
    const endMs = now - w * sevenDaysMs;
    const startMs = endMs - sevenDaysMs;
    weeklyCohorts.push({
      startMs,
      endMs,
      weekLabel:
        w === 0
          ? "This Week"
          : w === 1
            ? "Last Week"
            : `${formatShortDay(new Date(startMs))} – ${formatShortDay(new Date(endMs))}`,
      cohortSize: 0,
      d1Elig: 0,
      d1Ret: 0,
      d7Elig: 0,
      d7Ret: 0,
      d30Elig: 0,
      d30Ret: 0,
    });
  }

  const users = cachedRows.map((row) => {
    const prof = (row.profile_json ?? {}) as Partial<CFProfile>;
    const anal = (row.analytics_json ?? {}) as Partial<CFAnalyticsData>;
    const syncedTime = new Date(row.synced_at).getTime();
    const ageMs = now - syncedTime;
    const handleLower = row.cf_handle.toLowerCase();

    if (ageMs <= thirtyDaysMs) mauActors.add(handleLower);
    if (ageMs <= sevenDaysMs) wauActors.add(handleLower);
    if (ageMs <= oneDayMs) dauActors.add(handleLower);

    // Ensure synced day is included in activeDays
    let activeDays = activeDaysByHandle.get(handleLower);
    if (!activeDays) {
      activeDays = new Set<string>();
      activeDaysByHandle.set(handleLower, activeDays);
    }
    activeDays.add(row.synced_at.slice(0, 10));

    const meta = prof.monodotMeta;
    const joinedAtIso = meta?.joinedAt || row.synced_at;
    const joinedMs = new Date(joinedAtIso).getTime();
    const daysSinceJoin = Math.max(0, (now - joinedMs) / oneDayMs);

    const rating = typeof prof.rating === "number" ? prof.rating : 0;
    const rank = prof.rank || "Unrated";
    const solvedCount =
      typeof anal.totalSolvedCount === "number" ? anal.totalSolvedCount : 0;
    const baselineRating =
      typeof meta?.baselineRating === "number" ? meta.baselineRating : rating;
    const baselineSolved =
      typeof meta?.baselineSolvedCount === "number"
        ? meta.baselineSolvedCount
        : solvedCount;
    const postJoinSolves = Math.max(0, solvedCount - baselineSolved);
    const ratingGainSinceJoin =
      rating > 0 && baselineRating > 0 ? rating - baselineRating : 0;
    const momentum =
      typeof anal.momentumDelta === "number" ? anal.momentumDelta : 0;

    totalSolvedAcrossUsers += solvedCount;
    postJoinSolvesTotal += postJoinSolves;
    if (rating > 0) ratingSum += rating;
    if (rating > 0 && baselineRating > 0) {
      ratingGainSum += ratingGainSinceJoin;
      ratingGainEligible++;
      if (ratingGainSinceJoin > 0) improvedRatingUsers++;
    }
    if (typeof anal.momentumDelta === "number") {
      momentumSum += momentum;
      momentumCount++;
    }

    // Activation funnel counts
    const isOnboarded =
      Boolean(meta?.onboardingCompleted) ||
      onboardedEventHandles.has(handleLower) ||
      Boolean(prof.googleEmail && prof.googleEmail !== "—");
    if (isOnboarded) onboardedUsersCount++;
    if (promptedHandles.has(handleLower)) promptedUsersCount++;
    if (postJoinSolves > 0) postJoinSolversCount++;
    if (activeDays.size >= 3) habitUsersCount++;

    // WoW New User Growth
    if (now - joinedMs <= sevenDaysMs) {
      newUsersThis7d++;
    } else if (now - joinedMs <= 2 * sevenDaysMs) {
      newUsersPrev7d++;
    }

    // Retention check: active on any calendar day >= joinDay + N
    const activeDayTimestamps = Array.from(activeDays).map((d) =>
      new Date(`${d}T12:00:00Z`).getTime()
    );
    const returnedAfterDays = (n: number) =>
      activeDayTimestamps.some((t) => t - joinedMs >= n * oneDayMs - 12 * 3600 * 1000);

    const retD1 = daysSinceJoin >= 1 ? returnedAfterDays(1) : false;
    const retD7 = daysSinceJoin >= 7 ? returnedAfterDays(7) : false;
    const retD30 = daysSinceJoin >= 30 ? returnedAfterDays(30) : false;

    if (daysSinceJoin >= 1) {
      d1Eligible++;
      if (retD1) d1Retained++;
    }
    if (daysSinceJoin >= 7) {
      d7Eligible++;
      if (retD7) d7Retained++;
    }
    if (daysSinceJoin >= 30) {
      d30Eligible++;
      if (retD30) d30Retained++;
    }

    const matchingCohort = weeklyCohorts.find(
      (c) => joinedMs >= c.startMs && joinedMs <= c.endMs
    );
    if (matchingCohort) {
      matchingCohort.cohortSize++;
      if (daysSinceJoin >= 1) {
        matchingCohort.d1Elig++;
        if (retD1) matchingCohort.d1Ret++;
      }
      if (daysSinceJoin >= 7) {
        matchingCohort.d7Elig++;
        if (retD7) matchingCohort.d7Ret++;
      }
      if (daysSinceJoin >= 30) {
        matchingCohort.d30Elig++;
        if (retD30) matchingCohort.d30Ret++;
      }
    }

    // Campus / College breakdown
    const rawCampus =
      (meta?.college || prof.college || prof.organization || "").trim();
    const campusName = rawCampus ? rawCampus.slice(0, 48) : "Organic / Unspecified";
    const existingCampus = campusMap.get(campusName) ?? {
      users: 0,
      postJoinSolves: 0,
      ratingSum: 0,
      ratedCount: 0,
    };
    existingCampus.users++;
    existingCampus.postJoinSolves += postJoinSolves;
    if (rating > 0) {
      existingCampus.ratingSum += rating;
      existingCampus.ratedCount++;
    }
    campusMap.set(campusName, existingCampus);

    const minsAgo = Math.max(0, Math.round(ageMs / 60000));
    const timestampLabel =
      minsAgo < 2
        ? "Just now"
        : minsAgo < 60
          ? `${minsAgo}m ago`
          : minsAgo < 1440
            ? `${Math.round(minsAgo / 60)}h ago`
            : `${Math.round(minsAgo / 1440)}d ago`;

    const extMeta = (meta ?? {}) as Record<string, unknown>;
    const customLimit =
      typeof extMeta.customDailyLimit === "number"
        ? extMeta.customDailyLimit
        : null;

    return {
      id: `cf-${handleLower}`,
      handle: prof.handle || row.cf_handle,
      fullName: prof.fullName || "",
      email: prof.googleEmail || "—",
      college: campusName,
      background:
        (typeof extMeta.background === "string" && extMeta.background) ||
        prof.background ||
        "",
      role:
        (typeof extMeta.role === "string" && extMeta.role) || "student",
      ratingLabel: `${rating} ${rank}`,
      rating,
      baselineRating,
      ratingGainSinceJoin,
      solvedCount,
      postJoinSolves,
      activeDaysCount: activeDays.size,
      momentumDelta: momentum,
      status: (prof.isVerified === false ? "Pending Token" : "Verified") as
        | "Verified"
        | "Pending Token",
      timestampLabel,
      joinedLabel: new Date(joinedAtIso).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      promptsToday: promptsTodayByHandle.get(handleLower) ?? 0,
      dailyLimit: customLimit ?? 40,
      customDailyLimit: customLimit,
      suspended: Boolean(extMeta.suspended),
      suspendedReason:
        typeof extMeta.suspendedReason === "string"
          ? extMeta.suspendedReason
          : "",
      aiDisabled: Boolean(extMeta.aiDisabled),
      onboardingCompleted: Boolean(extMeta.onboardingCompleted),
      adminNotes:
        typeof extMeta.adminNotes === "string" ? extMeta.adminNotes : "",
    };
  });

  const dailySeries = Array.from(dailyMap.values()).map((d) => ({
    day: d.day,
    dateKey: d.dateKey,
    prompts: d.prompts,
    syncs: d.syncs,
    activeUsers: d.activeSet.size,
    avgLatencyMs:
      d.latencyCount > 0 ? Math.round(d.latencySum / d.latencyCount) : 0,
  }));

  const topTopics = Array.from(topicCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([topic, count]) => ({ topic, count }));

  const tickets = ticketRows.map((row) => ({
    id: row.id,
    code: row.code,
    category: row.category,
    subject: row.subject,
    description: row.description,
    pagePath: row.page_path,
    handle: row.cf_handle || "unknown",
    email: row.email || "",
    status: row.status,
    adminNote: row.admin_note || undefined,
    createdAt: new Date(row.created_at).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
  }));

  const auditLogs = events.slice(0, 80).map((ev) => ({
    id: ev.id,
    timestamp: new Date(ev.created_at).toLocaleString("en-US", {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }),
    actor: ev.actor_email,
    category: (ev.category === "ai_prompt"
      ? "ai"
      : ev.category === "cf_sync"
        ? "system"
        : ev.category) as "user" | "ai" | "library" | "preset" | "flag" | "system",
    action:
      ev.category === "ai_prompt"
        ? `AI Coach (${ev.action})`
        : ev.category === "cf_sync"
          ? `CF Sync (${ev.action})`
          : ev.action,
    detail: ev.detail,
  }));

  const dau = dauActors.size;
  const wau = wauActors.size;
  const mau = Math.max(mauActors.size, users.length);
  const stickinessPct = mau > 0 ? Math.round((dau / mau) * 100) : 0;

  // Investor & Growth computed structures
  const totalUsersCount = users.length;
  const pctOfTotal = (n: number) =>
    totalUsersCount > 0 ? Math.round((n / totalUsersCount) * 100) : 0;

  const avgPromptsPerActiveUser30d =
    mau > 0 ? Number((totalPrompts30d / mau).toFixed(1)) : 0;
  // Paid Gemini 3.5 Flash-Lite unit cost (~1,500 input + 600 output tokens ≈ $0.00035/prompt)
  const PAID_COST_PER_PROMPT_USD = 0.00035;
  const estimatedPaidCostPerActiveUserUsd = Number(
    (avgPromptsPerActiveUser30d * PAID_COST_PER_PROMPT_USD).toFixed(4)
  );
  const PRO_INR_199_USD = 2.35;
  const PRO_USD_5 = 5.0;
  const projectedGrossMarginInr199Pct = Number(
    Math.max(
      0,
      ((PRO_INR_199_USD - estimatedPaidCostPerActiveUserUsd) / PRO_INR_199_USD) *
        100
    ).toFixed(1)
  );
  const projectedGrossMarginUsd5Pct = Number(
    Math.max(
      0,
      ((PRO_USD_5 - estimatedPaidCostPerActiveUserUsd) / PRO_USD_5) * 100
    ).toFixed(1)
  );

  const FREE_DAILY_QUOTA_LIMIT = 1500;
  const freeQuotaUsedPct = Math.min(
    100,
    Number(((promptsTodayTotal / FREE_DAILY_QUOTA_LIMIT) * 100).toFixed(1))
  );

  const wowGrowthPct =
    newUsersPrev7d > 0
      ? Math.round(((newUsersThis7d - newUsersPrev7d) / newUsersPrev7d) * 100)
      : null;

  const campuses = Array.from(campusMap.entries())
    .sort((a, b) => b[1].users - a[1].users)
    .slice(0, 8)
    .map(([campus, data]) => ({
      campus,
      users: data.users,
      sharePct: pctOfTotal(data.users),
      postJoinSolves: data.postJoinSolves,
      avgRating:
        data.ratedCount > 0 ? Math.round(data.ratingSum / data.ratedCount) : 0,
    }));

  const investor = {
    retention: {
      d1Pct: d1Eligible > 0 ? Math.round((d1Retained / d1Eligible) * 100) : null,
      d7Pct: d7Eligible > 0 ? Math.round((d7Retained / d7Eligible) * 100) : null,
      d30Pct:
        d30Eligible > 0 ? Math.round((d30Retained / d30Eligible) * 100) : null,
      d1Eligible,
      d7Eligible,
      d30Eligible,
      cohorts: weeklyCohorts.map((c) => ({
        weekLabel: c.weekLabel,
        cohortSize: c.cohortSize,
        d1Pct: c.d1Elig > 0 ? Math.round((c.d1Ret / c.d1Elig) * 100) : null,
        d7Pct: c.d7Elig > 0 ? Math.round((c.d7Ret / c.d7Elig) * 100) : null,
        d30Pct: c.d30Elig > 0 ? Math.round((c.d30Ret / c.d30Elig) * 100) : null,
      })),
    },
    funnel: [
      {
        step: "Verified CF Handle",
        count: totalUsersCount,
        pct: totalUsersCount > 0 ? 100 : 0,
      },
      {
        step: "Completed Onboarding",
        count: onboardedUsersCount,
        pct: pctOfTotal(onboardedUsersCount),
      },
      {
        step: "Used AI Coach",
        count: promptedUsersCount,
        pct: pctOfTotal(promptedUsersCount),
      },
      {
        step: "Solved ≥1 Post-Join",
        count: postJoinSolversCount,
        pct: pctOfTotal(postJoinSolversCount),
      },
      {
        step: "Habit Formed (3+ Days)",
        count: habitUsersCount,
        pct: pctOfTotal(habitUsersCount),
      },
    ],
    learningImpact: {
      postJoinSolvesTotal,
      avgRatingGainSinceJoin:
        ratingGainEligible > 0
          ? Math.round(ratingGainSum / ratingGainEligible)
          : 0,
      improvedRatingUsersPct:
        ratingGainEligible > 0
          ? Math.round((improvedRatingUsers / ratingGainEligible) * 100)
          : 0,
      weeklyActiveSolvers: wau,
    },
    growth: {
      newUsersThis7d,
      newUsersPrev7d,
      wowGrowthPct,
      campuses,
    },
    unitEconomics: {
      promptsToday: promptsTodayTotal,
      freeDailyQuotaLimit: FREE_DAILY_QUOTA_LIMIT,
      freeQuotaUsedPct,
      avgPromptsPerActiveUser30d,
      paidCostPerPromptUsd: PAID_COST_PER_PROMPT_USD,
      estimatedPaidCostPerActiveUserUsd,
      projectedGrossMarginInr199Pct,
      projectedGrossMarginUsd5Pct,
      currentMonthlyBurnUsd: 0,
    },
    featureAdoption: {
      coachPrompts30d,
      optimizerRuns30d,
      optimizerUsers: optimizerHandles.size,
      syncs30d: totalSyncs30d,
    },
  };

  return NextResponse.json({
    connected: true,
    dbLatencyMs,
    kpis: {
      totalUsers: users.length,
      dau,
      wau,
      mau,
      stickinessPct,
      totalPrompts30d,
      geminiLiveRatePct:
        totalPrompts30d > 0
          ? Math.round((geminiLivePrompts / totalPrompts30d) * 100)
          : 100,
      avgAiLatencyMs:
        aiLatencySamples > 0
          ? Math.round(totalAiLatencyMs / aiLatencySamples)
          : 0,
      totalSyncs30d,
      cacheHitRatePct:
        totalSyncs30d > 0
          ? Math.round((cacheHitSyncs / totalSyncs30d) * 100)
          : 0,
      avgRating: users.length > 0 ? Math.round(ratingSum / users.length) : 0,
      avgMomentumDelta:
        momentumCount > 0 ? Math.round(momentumSum / momentumCount) : 0,
      totalSolvedAcrossUsers,
      openTickets: tickets.filter((t) => t.status !== "resolved").length,
      totalTickets: tickets.length,
      estimatedAiCostUsd: 0, // Free tier gemini-3.5-flash-lite
    },
    investor,
    dailySeries,
    topTopics,
    users,
    tickets,
    auditLogs,
  });
}
