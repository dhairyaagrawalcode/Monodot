import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdmin,
  isRequestAdminAuthorized,
} from "@/lib/supabase/server";
import { logPlatformEvent } from "@/lib/supabase/telemetry";

type AdminUserAction =
  | "update_profile"
  | "toggle_suspend"
  | "toggle_verify"
  | "force_reonboarding"
  | "reset_today_quota"
  | "delete_user";

interface AdminUserPatch {
  fullName?: string;
  email?: string;
  college?: string;
  background?: string;
  role?: "student" | "mentor" | "beta" | "admin";
  customDailyLimit?: number | null;
  adminNotes?: string;
  suspended?: boolean;
  suspendedReason?: string;
  isVerified?: boolean;
  aiDisabled?: boolean;
}

export async function POST(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { error: "Supabase not configured." },
      { status: 503 }
    );
  }

  try {
    const body = (await req.json()) as {
      handle?: string;
      action?: AdminUserAction;
      patch?: AdminUserPatch;
    };

    const cleanHandle = (body.handle || "").trim();
    const action = body.action;
    if (!cleanHandle || !action) {
      return NextResponse.json(
        { error: "Missing handle or action." },
        { status: 400 }
      );
    }

    const handleKey = cleanHandle.toLowerCase();

    if (action === "reset_today_quota") {
      const todayStartUtc = `${new Date().toISOString().slice(0, 10)}T00:00:00.000Z`;
      await supabase
        .from("admin_audit_logs")
        .delete()
        .ilike("actor_email", cleanHandle)
        .in("category", ["ai_prompt", "optimize"])
        .gte("created_at", todayStartUtc);

      void logPlatformEvent({
        actor: "admin",
        category: "user",
        action: "reset_today_quota",
        detail: { handle: cleanHandle },
      });

      return NextResponse.json({ ok: true, handle: cleanHandle, quotaReset: true });
    }

    if (action === "delete_user") {
      const { error } = await supabase
        .from("cf_sync_cache")
        .delete()
        .eq("cf_handle", handleKey);

      if (error) {
        return NextResponse.json({ error: error.message }, { status: 500 });
      }

      void logPlatformEvent({
        actor: "admin",
        category: "user",
        action: "delete_user",
        detail: { handle: cleanHandle },
      });

      return NextResponse.json({ ok: true, deleted: true, handle: cleanHandle });
    }

    const { data: existing, error: fetchErr } = await supabase
      .from("cf_sync_cache")
      .select("cf_handle, profile_json, analytics_json, synced_at")
      .eq("cf_handle", handleKey)
      .maybeSingle();

    if (fetchErr || !existing?.profile_json) {
      return NextResponse.json(
        { error: `User "${cleanHandle}" not found in database.` },
        { status: 404 }
      );
    }

    const prof = existing.profile_json as Record<string, unknown>;
    const existingMeta = (prof.monodotMeta ?? {}) as Record<string, unknown>;
    const patch = body.patch ?? {};

    let updatedProfile: Record<string, unknown> = { ...prof };
    let updatedMeta: Record<string, unknown> = { ...existingMeta };

    if (action === "update_profile") {
      if (typeof patch.fullName === "string") {
        updatedProfile.fullName = patch.fullName.trim().slice(0, 80);
      }
      if (typeof patch.email === "string") {
        updatedProfile.googleEmail = patch.email.trim().slice(0, 120);
      }
      if (typeof patch.college === "string") {
        const cleanCollege = patch.college.trim().slice(0, 80);
        updatedProfile.college = cleanCollege;
        updatedMeta.college = cleanCollege;
      }
      if (typeof patch.background === "string") {
        updatedProfile.background = patch.background.trim().slice(0, 40);
        updatedMeta.background = patch.background.trim().slice(0, 40);
      }
      if (patch.role) {
        updatedMeta.role = patch.role;
      }
      if (patch.customDailyLimit !== undefined) {
        updatedMeta.customDailyLimit =
          patch.customDailyLimit === null
            ? null
            : Math.max(0, Math.min(999, Math.round(patch.customDailyLimit)));
      }
      if (typeof patch.adminNotes === "string") {
        updatedMeta.adminNotes = patch.adminNotes.slice(0, 1000);
      }
      if (typeof patch.aiDisabled === "boolean") {
        updatedMeta.aiDisabled = patch.aiDisabled;
      }
      if (typeof patch.suspended === "boolean") {
        updatedMeta.suspended = patch.suspended;
      }
      if (typeof patch.suspendedReason === "string") {
        updatedMeta.suspendedReason = patch.suspendedReason.trim().slice(0, 240);
      }
      if (typeof patch.isVerified === "boolean") {
        updatedProfile.isVerified = patch.isVerified;
      }
    } else if (action === "toggle_suspend") {
      const nextSuspended =
        typeof patch.suspended === "boolean"
          ? patch.suspended
          : !Boolean(existingMeta.suspended);
      updatedMeta.suspended = nextSuspended;
      if (nextSuspended && typeof patch.suspendedReason === "string") {
        updatedMeta.suspendedReason = patch.suspendedReason.trim().slice(0, 240);
      }
      if (!nextSuspended) {
        updatedMeta.suspendedReason = "";
      }
    } else if (action === "toggle_verify") {
      const nextVerified =
        typeof patch.isVerified === "boolean"
          ? patch.isVerified
          : !Boolean(prof.isVerified);
      updatedProfile.isVerified = nextVerified;
    } else if (action === "force_reonboarding") {
      updatedMeta.onboardingCompleted = false;
      updatedMeta.onboardedAt = null;
    }

    updatedProfile.monodotMeta = updatedMeta;

    const { error: updateErr } = await supabase
      .from("cf_sync_cache")
      .update({ profile_json: updatedProfile })
      .eq("cf_handle", handleKey);

    if (updateErr) {
      return NextResponse.json({ error: updateErr.message }, { status: 500 });
    }

    void logPlatformEvent({
      actor: "admin",
      category: "user",
      action,
      detail: {
        handle: cleanHandle,
        patch,
      },
    });

    return NextResponse.json({
      ok: true,
      handle: cleanHandle,
      profile: updatedProfile,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to update user record.",
      },
      { status: 500 }
    );
  }
}
