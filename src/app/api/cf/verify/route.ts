import { NextRequest, NextResponse } from "next/server";
import { fetchCFUser, syncCFProfileAndAnalytics } from "@/lib/cf/engine";
import {
  createCFVerifyChallenge,
  getPersistedAdminConfig,
  getSupabaseAdmin,
  setUserSessionCookie,
  verifyCFVerifyChallenge,
} from "@/lib/supabase/server";
import { logPlatformEvent } from "@/lib/supabase/telemetry";

const VERIFY_WINDOW_MS = 60 * 1000;
const VERIFY_MAX_PER_WINDOW = 10;

declare global {
  var __monodotVerifyRate:
    | Map<string, { count: number; resetAt: number }>
    | undefined;
}

function checkVerifyRateLimit(req: NextRequest): boolean {
  if (!globalThis.__monodotVerifyRate) {
    globalThis.__monodotVerifyRate = new Map();
  }
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local";
  const now = Date.now();
  const rec = globalThis.__monodotVerifyRate.get(ip);
  if (!rec || rec.resetAt <= now) {
    globalThis.__monodotVerifyRate.set(ip, {
      count: 1,
      resetAt: now + VERIFY_WINDOW_MS,
    });
    return true;
  }
  if (rec.count >= VERIFY_MAX_PER_WINDOW) return false;
  rec.count++;
  return true;
}

// GET /api/cf/verify — Issue a server-signed, time-limited verification code
export async function GET() {
  const issued = createCFVerifyChallenge();
  return NextResponse.json(issued, {
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

export async function POST(req: NextRequest) {
  try {
    if (!checkVerifyRateLimit(req)) {
      return NextResponse.json(
        { error: "Too many verification attempts. Please wait a minute." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const {
      handle,
      token,
      challenge,
      timezone = "Asia/Kolkata",
      targetRating = 1600,
      googleEmail = "",
    } = body as {
      handle?: string;
      token?: string;
      challenge?: string;
      timezone?: string;
      targetRating?: number;
      googleEmail?: string;
    };

    if (!handle || !handle.trim()) {
      return NextResponse.json(
        { error: "Please enter a valid Codeforces handle." },
        { status: 400 }
      );
    }

    if (!token || !challenge || !verifyCFVerifyChallenge(token, challenge)) {
      return NextResponse.json(
        {
          error:
            "Verification code expired or invalid. Refresh the code and try again.",
        },
        { status: 400 }
      );
    }

    const cfUser = await fetchCFUser(handle.trim());
    const cleanToken = token.trim();
    const firstName = (cfUser.firstName ?? "").trim();
    const organization = (cfUser.organization ?? "").trim();
    const matched =
      firstName.includes(cleanToken) || organization.includes(cleanToken);

    if (!matched) {
      return NextResponse.json(
        {
          error: `Code "${cleanToken}" was not found in ${cfUser.handle}'s First Name ("${firstName || "empty"}") or Organization ("${organization || "empty"}"). Save your Codeforces Social Settings and wait 3 seconds before clicking Verify.`,
        },
        { status: 422 }
      );
    }

    const supabase = getSupabaseAdmin();
    const handleKey = cfUser.handle.toLowerCase();
    let existingProfile: Record<string, unknown> | undefined;
    let existingMeta: Record<string, unknown> | undefined;

    if (supabase) {
      try {
        const { data: existing } = await supabase
          .from("cf_sync_cache")
          .select("profile_json, synced_at")
          .eq("cf_handle", handleKey)
          .maybeSingle();

        if (existing?.profile_json) {
          existingProfile = existing.profile_json as Record<string, unknown>;
          existingMeta = (existingProfile.monodotMeta ?? {}) as Record<
            string,
            unknown
          >;
        }
      } catch {}
    }

    // Enforce Admin "Allow New Signups" flag for brand-new handles
    const adminCfg = await getPersistedAdminConfig();
    if (!existingProfile && adminCfg.allowNewSignups === false) {
      return NextResponse.json(
        {
          error:
            "New signups are currently paused by the administrator. Please check back later.",
        },
        { status: 403 }
      );
    }

    // Never allow a suspended user to bypass suspension by re-verifying!
    if (existingMeta?.suspended === true) {
      const reason =
        typeof existingMeta.suspendedReason === "string" &&
        existingMeta.suspendedReason
          ? ` Reason: ${existingMeta.suspendedReason}`
          : "";
      return NextResponse.json(
        {
          error: `This Monodot account is currently suspended.${reason}`,
        },
        { status: 403 }
      );
    }

    const synced = await syncCFProfileAndAnalytics(
      cfUser.handle,
      timezone,
      targetRating,
      googleEmail,
      cfUser
    );

    // Preserve existing profile fields & monodotMeta (never wipe admin overrides or Day-0 baseline!)
    const nowIso = new Date().toISOString();
    const mergedProfile = {
      ...synced.profile,
      isVerified: true,
      fullName:
        (existingProfile?.fullName as string) || synced.profile.fullName || "",
      ...(typeof existingProfile?.age === "number"
        ? { age: existingProfile.age }
        : {}),
      googleEmail:
        googleEmail.trim() ||
        (existingProfile?.googleEmail as string) ||
        synced.profile.googleEmail ||
        "",
      background:
        (existingProfile?.background as string) ||
        synced.profile.background ||
        "",
      college:
        (existingMeta?.college as string) ||
        (existingProfile?.college as string) ||
        synced.profile.college ||
        "",
      monodotMeta: {
        ...(existingMeta ?? {}),
        joinedAt: (existingMeta?.joinedAt as string) ?? nowIso,
        baselineRating:
          typeof existingMeta?.baselineRating === "number"
            ? existingMeta.baselineRating
            : synced.profile.rating,
        baselineSolvedCount:
          typeof existingMeta?.baselineSolvedCount === "number"
            ? existingMeta.baselineSolvedCount
            : synced.analytics.totalSolvedCount,
        college: (existingMeta?.college as string) ?? "",
        background: (existingMeta?.background as string) ?? "",
        onboardingCompleted: Boolean(existingMeta?.onboardingCompleted),
        onboardedAt: existingMeta?.onboardedAt,
      },
    };

    if (supabase) {
      try {
        await supabase.from("cf_sync_cache").upsert(
          {
            cf_handle: handleKey,
            profile_json: mergedProfile,
            analytics_json: synced.analytics,
            synced_at: nowIso,
          },
          { onConflict: "cf_handle" }
        );
      } catch {}
    }

    void logPlatformEvent({
      actor: cfUser.handle,
      category: "user",
      action: "Verified Codeforces Handle",
      detail: {
        handle: cfUser.handle,
        rating: mergedProfile.rating,
        rank: mergedProfile.rank,
      },
    });

    const res = NextResponse.json({
      verified: true,
      profile: mergedProfile,
      analytics: synced.analytics,
    });
    setUserSessionCookie(res, cfUser.handle);
    return res;
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to verify Codeforces handle.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
