import { NextRequest, NextResponse } from "next/server";
import {
  getAuthenticatedUserHandle,
  getSupabaseAdmin,
  isRequestAdminAuthorized,
} from "@/lib/supabase/server";
import { logPlatformEvent } from "@/lib/supabase/telemetry";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as {
      handle?: string;
      fullName?: string;
      age?: number;
      email?: string;
      college?: string;
      background?: string;
      targetRating?: number;
      dailyProblemGoal?: number;
    };

    const cleanHandle = (body.handle || "").trim();
    if (!cleanHandle) {
      return NextResponse.json({ ok: false }, { status: 400 });
    }

    const handleKey = cleanHandle.toLowerCase();
    const sessionHandle = getAuthenticatedUserHandle(req);
    const isAdmin = isRequestAdminAuthorized(req);
    if (!isAdmin && sessionHandle !== handleKey) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    const fullName = (body.fullName || "").trim().slice(0, 80);
    const age =
      typeof body.age === "number" && body.age > 0 && body.age < 120
        ? Math.round(body.age)
        : undefined;
    const college = (body.college || "").trim().slice(0, 80);
    const background = (body.background || "").trim().slice(0, 40);
    const email = (body.email || "").trim().slice(0, 120);
    const nowIso = new Date().toISOString();

    const supabase = getSupabaseAdmin();
    if (supabase) {
      try {
        const { data: existing } = await supabase
          .from("cf_sync_cache")
          .select("profile_json, analytics_json, synced_at")
          .eq("cf_handle", handleKey)
          .maybeSingle();

        if (existing?.profile_json) {
          const prof = existing.profile_json as Record<string, unknown>;
          const anal = (existing.analytics_json ?? {}) as {
            totalSolvedCount?: number;
          };
          const prevMeta = (prof.monodotMeta ?? {}) as Record<string, unknown>;

          const mergedProfile = {
            ...prof,
            fullName: fullName || (prof.fullName as string) || "",
            ...(age ? { age } : {}),
            googleEmail: email || (prof.googleEmail as string) || "",
            college: college || (prevMeta.college as string) || "",
            background: background || (prof.background as string) || "",
            monodotMeta: {
              ...prevMeta,
              joinedAt:
                (prevMeta.joinedAt as string) || existing.synced_at || nowIso,
              baselineRating:
                typeof prevMeta.baselineRating === "number"
                  ? prevMeta.baselineRating
                  : typeof prof.rating === "number"
                    ? prof.rating
                    : 0,
              baselineSolvedCount:
                typeof prevMeta.baselineSolvedCount === "number"
                  ? prevMeta.baselineSolvedCount
                  : typeof anal.totalSolvedCount === "number"
                    ? anal.totalSolvedCount
                    : 0,
              college: college || (prevMeta.college as string) || "",
              background: background || (prevMeta.background as string) || "",
              onboardingCompleted: true,
              onboardedAt: nowIso,
            },
          };

          await supabase
            .from("cf_sync_cache")
            .update({ profile_json: mergedProfile })
            .eq("cf_handle", handleKey);
        }
      } catch (err) {
        console.error("[Monodot onboarding telemetry]", err);
      }
    }

    void logPlatformEvent({
      actor: cleanHandle,
      category: "onboarding",
      action: "onboarding_complete",
      detail: {
        college: college || "Unspecified",
        background: background || "Unspecified",
        targetRating: body.targetRating ?? 1600,
        dailyProblemGoal: body.dailyProblemGoal ?? 3,
      },
    });

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}
