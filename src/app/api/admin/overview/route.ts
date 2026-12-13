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

  const dauActors = new Set<string>();
  const wauActors = new Set<string>();
  const mauActors = new Set<string>();

  let totalPrompts30d = 0;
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
      ev.category === "ai_prompt" || ev.category === "cf_sync";

    if (isUserEvent && actorKey && actorKey !== "admin") {
      if (ageMs <= thirtyDaysMs) mauActors.add(actorKey);
      if (ageMs <= sevenDaysMs) wauActors.add(actorKey);
      if (ageMs <= oneDayMs) dauActors.add(actorKey);
    }

    const bucket = dailyMap.get(evDay);
    const parsed = safeParseJson(ev.detail);

    if (ev.category === "ai_prompt") {
      totalPrompts30d++;
      if (evDay === todayIso && actorKey) {
        promptsTodayByHandle.set(
          actorKey,
          (promptsTodayByHandle.get(actorKey) ?? 0) + 1
        );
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

  // Also include recently synced handles from cf_sync_cache in DAU/WAU/MAU
  let totalSolvedAcrossUsers = 0;
  let momentumSum = 0;
  let momentumCount = 0;
  let ratingSum = 0;

  const users = cachedRows.map((row) => {
    const prof = (row.profile_json ?? {}) as Partial<CFProfile>;
    const anal = (row.analytics_json ?? {}) as Partial<CFAnalyticsData>;
    const syncedTime = new Date(row.synced_at).getTime();
    const ageMs = now - syncedTime;
    const handleLower = row.cf_handle.toLowerCase();

    if (ageMs <= thirtyDaysMs) mauActors.add(handleLower);
    if (ageMs <= sevenDaysMs) wauActors.add(handleLower);
    if (ageMs <= oneDayMs) dauActors.add(handleLower);

    const rating = typeof prof.rating === "number" ? prof.rating : 0;
    const rank = prof.rank || "Unrated";
    const solvedCount =
      typeof anal.totalSolvedCount === "number" ? anal.totalSolvedCount : 0;
    const momentum =
      typeof anal.momentumDelta === "number" ? anal.momentumDelta : 0;

    totalSolvedAcrossUsers += solvedCount;
    if (rating > 0) ratingSum += rating;
    if (typeof anal.momentumDelta === "number") {
      momentumSum += momentum;
      momentumCount++;
    }

    const minsAgo = Math.max(0, Math.round(ageMs / 60000));
    const timestampLabel =
      minsAgo < 2
        ? "Just now"
        : minsAgo < 60
          ? `${minsAgo}m ago`
          : minsAgo < 1440
            ? `${Math.round(minsAgo / 60)}h ago`
            : `${Math.round(minsAgo / 1440)}d ago`;

    return {
      id: `cf-${handleLower}`,
      handle: prof.handle || row.cf_handle,
      email: prof.googleEmail || "—",
      ratingLabel: `${rating} ${rank}`,
      rating,
      solvedCount,
      momentumDelta: momentum,
      status: (prof.isVerified === false ? "Pending Token" : "Verified") as
        | "Verified"
        | "Pending Token",
      timestampLabel,
      joinedLabel: new Date(row.synced_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      promptsToday: promptsTodayByHandle.get(handleLower) ?? 0,
      dailyLimit: 40,
      suspended: false,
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
    dailySeries,
    topTopics,
    users,
    tickets,
    auditLogs,
  });
}
