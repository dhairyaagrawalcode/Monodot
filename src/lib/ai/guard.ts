import { NextRequest } from "next/server";
import {
  getAuthenticatedUserHandle,
  getPersistedAdminConfig,
  getSupabaseAdmin,
  isRequestAdminAuthorized,
} from "@/lib/supabase/server";

/**
 * Computes the UTC ISO timestamp corresponding to 00:00:00 of "today" in the given IANA timezone.
 * Falls back cleanly to UTC midnight if timezone is invalid.
 */
export function getStartOfTodayIsoInTz(timezone = "Asia/Kolkata"): string {
  try {
    const now = new Date();
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: timezone,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }).formatToParts(now);

    const get = (type: string) =>
      Number(parts.find((p) => p.type === type)?.value ?? "0");
    const h = get("hour") % 24;
    const m = get("minute");
    const s = get("second");
    const elapsedMs = ((h * 60 + m) * 60 + s) * 1000 + now.getMilliseconds();
    return new Date(now.getTime() - elapsedMs).toISOString();
  } catch {
    return `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
  }
}

export async function getUserPromptsTodayCount(
  handle: string,
  timezone = "Asia/Kolkata"
): Promise<number> {
  const supabase = getSupabaseAdmin();
  if (!supabase || !handle) return 0;
  const startIso = getStartOfTodayIsoInTz(timezone);
  try {
    const { count } = await supabase
      .from("admin_audit_logs")
      .select("id", { count: "exact", head: true })
      .ilike("actor_email", handle)
      .in("category", ["ai_prompt", "optimize"])
      .gte("created_at", startIso);
    return typeof count === "number" ? count : 0;
  } catch {
    return 0;
  }
}

export interface AiGuardResult {
  allowed: boolean;
  status?: number;
  error?: string;
  adminConfig: Awaited<ReturnType<typeof getPersistedAdminConfig>>;
  promptsToday: number;
  dailyLimit: number;
}

/**
 * Server-side enforcement for /api/chat and /api/optimize:
 * checks maintenanceMode, account suspension, per-user AI kill switch, and daily prompt quota.
 */
export async function enforceAiAccessAndQuota(
  req: NextRequest,
  claimedHandle: string,
  timezone = "Asia/Kolkata"
): Promise<AiGuardResult> {
  const adminConfig = await getPersistedAdminConfig();
  const isAdmin = isRequestAdminAuthorized(req);

  if (adminConfig.maintenanceMode && !isAdmin) {
    return {
      allowed: false,
      status: 503,
      error:
        "Monodot is temporarily in Maintenance Mode. Please check back shortly.",
      adminConfig,
      promptsToday: 0,
      dailyLimit: adminConfig.dailyPromptLimitPerUser ?? 40,
    };
  }

  const sessionHandle = getAuthenticatedUserHandle(req);
  const effectiveHandle = (sessionHandle || claimedHandle || "")
    .trim()
    .toLowerCase();

  let dailyLimit = adminConfig.dailyPromptLimitPerUser ?? 40;
  const supabase = getSupabaseAdmin();

  if (supabase && effectiveHandle && effectiveHandle !== "anonymous") {
    try {
      const { data } = await supabase
        .from("cf_sync_cache")
        .select("profile_json")
        .eq("cf_handle", effectiveHandle)
        .maybeSingle();

      if (data?.profile_json) {
        const prof = data.profile_json as Record<string, unknown>;
        const meta = (prof.monodotMeta ?? {}) as Record<string, unknown>;

        if (meta.suspended === true && !isAdmin) {
          return {
            allowed: false,
            status: 403,
            error:
              typeof meta.suspendedReason === "string" && meta.suspendedReason
                ? `Account suspended: ${meta.suspendedReason}`
                : "Your account has been suspended by an administrator.",
            adminConfig,
            promptsToday: 0,
            dailyLimit,
          };
        }

        if (meta.aiDisabled === true && !isAdmin) {
          return {
            allowed: false,
            status: 403,
            error:
              "AI Coach & Optimizer access is currently disabled for your account.",
            adminConfig,
            promptsToday: 0,
            dailyLimit,
          };
        }

        if (typeof meta.customDailyLimit === "number") {
          dailyLimit = Math.max(0, meta.customDailyLimit);
        }
      }
    } catch {}
  }

  const promptsToday = effectiveHandle
    ? await getUserPromptsTodayCount(effectiveHandle, timezone)
    : 0;

  if (!isAdmin && dailyLimit >= 0 && promptsToday >= dailyLimit) {
    return {
      allowed: false,
      status: 429,
      error: `Daily AI limit reached (${promptsToday}/${dailyLimit} prompts used today). Resets at midnight.`,
      adminConfig,
      promptsToday,
      dailyLimit,
    };
  }

  return {
    allowed: true,
    adminConfig,
    promptsToday,
    dailyLimit,
  };
}
