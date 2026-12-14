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
    let existingMeta:
      | {
          joinedAt?: string;
          baselineRating?: number;
          baselineSolvedCount?: number;
          college?: string;
          background?: string;
          onboardingCompleted?: boolean;
          onboardedAt?: string;
        }
      | undefined;

    if (supabase) {
      try {
        const { data: cached } = await supabase
          .from("cf_sync_cache")
          .select("profile_json, analytics_json, synced_at")
          .eq("cf_handle", handleKey)
          .maybeSingle();

        const cachedProfile = cached?.profile_json as
          | {
              rating?: number;
              googleEmail?: string;
              monodotMeta?: typeof existingMeta;
            }
          | undefined;
        const cachedAnalytics = cached?.analytics_json as
          | { totalSolvedCount?: number }
          | undefined;

        if (cachedProfile?.monodotMeta) {
          existingMeta = cachedProfile.monodotMeta;
        } else if (cached?.synced_at) {
          existingMeta = {
            joinedAt: cached.synced_at,
            baselineRating: cachedProfile?.rating ?? 0,
            baselineSolvedCount: cachedAnalytics?.totalSolvedCount ?? 0,
          };
        }

        if (!force && cached?.synced_at) {
          const ageMs = Date.now() - new Date(cached.synced_at).getTime();
          if (ageMs < CF_CACHE_TTL_MS && cached.profile_json && cached.analytics_json) {
            void logPlatformEvent({
              actor: cleanHandle,
              category: "cf_sync",
              action: "cache_hit",
              detail: {
                latencyMs: Date.now() - startedAt,
                rating: cachedProfile?.rating ?? 0,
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

    // 3. Upsert fresh snapshot into Supabase cf_sync_cache while preserving Day-0 baseline metadata
    const nowIso = new Date().toISOString();
    const profileWithMeta = {
      ...synced.profile,
      college: existingMeta?.college ?? synced.profile.college,
      monodotMeta: {
        joinedAt: existingMeta?.joinedAt ?? nowIso,
        baselineRating:
          typeof existingMeta?.baselineRating === "number"
            ? existingMeta.baselineRating
            : synced.profile.rating,
        baselineSolvedCount:
          typeof existingMeta?.baselineSolvedCount === "number"
            ? existingMeta.baselineSolvedCount
            : synced.analytics.totalSolvedCount,
        college: existingMeta?.college ?? "",
        background: existingMeta?.background ?? "",
        onboardingCompleted: existingMeta?.onboardingCompleted ?? false,
        onboardedAt: existingMeta?.onboardedAt,
      },
    };

    if (supabase) {
      try {
        await supabase.from("cf_sync_cache").upsert(
          {
            cf_handle: handleKey,
            profile_json: profileWithMeta,
            analytics_json: synced.analytics,
            synced_at: nowIso,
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
