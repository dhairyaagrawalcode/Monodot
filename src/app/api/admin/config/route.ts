import { NextRequest, NextResponse } from "next/server";
import {
  getPersistedAdminConfig,
  getSupabaseAdmin,
  invalidateAdminConfigCache,
  isRequestAdminAuthorized,
} from "@/lib/supabase/server";
import { logPlatformEvent } from "@/lib/supabase/telemetry";
import { AdminConfig } from "@/types/monodot";

export async function GET(req: NextRequest) {
  const isAdmin = isRequestAdminAuthorized(req);
  const full = await getPersistedAdminConfig(isAdmin);

  if (isAdmin) {
    return NextResponse.json(
      { config: full, persisted: true },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }

  // Public-safe subset for all connected users (feature flags, global banner, limits)
  const publicConfig: Partial<AdminConfig> = {
    maintenanceMode: full.maintenanceMode,
    allowNewSignups: full.allowNewSignups,
    enableBookmarks: full.enableBookmarks,
    enableHintTimerDrawer: full.enableHintTimerDrawer,
    announcementEnabled: full.announcementEnabled,
    announcementText: full.announcementText,
    announcementTone: full.announcementTone,
    dailyPromptLimitPerUser: full.dailyPromptLimitPerUser,
    maxProblemsPerReply: full.maxProblemsPerReply,
    defaultResetTimezone: full.defaultResetTimezone,
  };

  return NextResponse.json(
    { config: publicConfig, persisted: true },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function POST(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: true, persisted: false });
  }

  try {
    const body = (await req.json()) as { config?: Partial<AdminConfig> };
    if (!body?.config || typeof body.config !== "object") {
      return NextResponse.json(
        { error: "Missing config payload." },
        { status: 400 }
      );
    }

    const existing = await getPersistedAdminConfig(true);
    const merged: Partial<AdminConfig> = {
      ...existing,
      ...body.config,
    };

    const { error } = await supabase.from("admin_config").upsert(
      {
        id: 1,
        config: merged,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    invalidateAdminConfigCache();

    void logPlatformEvent({
      actor: "admin",
      category: "flag",
      action: "Updated Platform Config",
      detail: Object.keys(body.config).join(", "),
    });

    return NextResponse.json({ ok: true, persisted: true, config: merged });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to save admin config.",
      },
      { status: 500 }
    );
  }
}
