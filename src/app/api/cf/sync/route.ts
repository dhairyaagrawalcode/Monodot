import { NextRequest, NextResponse } from "next/server";
import { syncCFProfileAndAnalytics } from "@/lib/cf/engine";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { logPlatformEvent } from "@/lib/supabase/telemetry";

const CF_CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes per handle

export async function GET(req: NextRequest) {
  const startedAt = Date.now();
  try {
    const { searchParams } = new URL(req.url);
    const handle = searchParams.get("handle");
    const timezone = searchParams.get("timezone") ?? "Asia/Kolkata";
    const targetRating = Number(searchParams.get("targetRating") ?? "1600");
    const googleEmail = searchParams.get("email") ?? "";
    const force = searchParams.get("force") === "1";

    if (!handle || !handle.trim()) {
      return NextResponse.json(
        { error: "Missing Codeforces handle." },
        { status: 400 }
      );
    }

    const cleanHandle = handle.trim();
    const handleKey = cleanHandle.toLowerCase();
    const supabase = getSupabaseAdmin();

    // 1. Check Supabase cf_sync_cache first (prevents hammering CF API at 5k+ users)
    if (supabase && !force) {
      try {
        const { data: cached } = await supabase
          .from("cf_sync_cache")
          .select("profile_json, analytics_json, synced_at")
          .eq("cf_handle", handleKey)
          .maybeSingle();

        if (cached?.synced_at) {
          const ageMs = Date.now() - new Date(cached.synced_at).getTime();
          if (ageMs < CF_CACHE_TTL_MS && cached.profile_json && cached.analytics_json) {
            void logPlatformEvent({
              actor: cleanHandle,
              category: "cf_sync",
              action: "cache_hit",
              detail: {
                latencyMs: Date.now() - startedAt,
                rating: (cached.profile_json as { rating?: number })?.rating ?? 0,
              },
            });
            return NextResponse.json({
              profile: cached.profile_json,
              analytics: cached.analytics_json,
              cacheHit: true,
            });
          }
        }
      } catch {
        // Non-fatal: fall through to live Codeforces API
      }
    }

    // 2. Fetch fresh data from Codeforces API
    const synced = await syncCFProfileAndAnalytics(
      cleanHandle,
      timezone,
      targetRating,
      googleEmail
    );

    // 3. Upsert fresh snapshot into Supabase cf_sync_cache (non-blocking error handling)
    if (supabase) {
      try {
        await supabase.from("cf_sync_cache").upsert(
          {
            cf_handle: handleKey,
            profile_json: synced.profile,
            analytics_json: synced.analytics,
            synced_at: new Date().toISOString(),
          },
          { onConflict: "cf_handle" }
        );
      } catch (cacheErr) {
        console.error("[Monodot cf_sync_cache upsert]", cacheErr);
      }
    }

    void logPlatformEvent({
      actor: cleanHandle,
      category: "cf_sync",
      action: "live_sync",
      detail: {
        latencyMs: Date.now() - startedAt,
        rating: synced.profile.rating,
        solved: synced.analytics.totalSolvedCount,
      },
    });

    return NextResponse.json({ ...synced, cacheHit: false });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to sync Codeforces data.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
