import { NextRequest, NextResponse } from "next/server";
import { fetchCFUser, syncCFProfileAndAnalytics } from "@/lib/cf/engine";
import { getSupabaseAdmin } from "@/lib/supabase/server";
import { logPlatformEvent } from "@/lib/supabase/telemetry";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      handle,
      token,
      timezone = "Asia/Kolkata",
      targetRating = 1600,
      googleEmail = "",
    } = body as {
      handle?: string;
      token?: string;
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

    if (!token || !token.trim().startsWith("monodot-verify-")) {
      return NextResponse.json(
        { error: "A valid Monodot verification token is required." },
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

    const synced = await syncCFProfileAndAnalytics(
      cfUser.handle,
      timezone,
      targetRating,
      googleEmail,
      cfUser
    );

    // Cache verified handle in Supabase Postgres immediately
    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        await supabase.from("cf_sync_cache").upsert(
          {
            cf_handle: cfUser.handle.toLowerCase(),
            profile_json: synced.profile,
            analytics_json: synced.analytics,
            synced_at: new Date().toISOString(),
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
        rating: synced.profile.rating,
        rank: synced.profile.rank,
      },
    });

    return NextResponse.json({
      verified: true,
      ...synced,
    });
  } catch (err) {
    const message =
      err instanceof Error
        ? err.message
        : "Failed to verify Codeforces handle.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}
