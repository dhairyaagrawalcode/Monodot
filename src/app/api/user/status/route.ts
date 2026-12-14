import { NextRequest, NextResponse } from "next/server";
import {
  getAuthenticatedUserHandle,
  getSupabaseAdmin,
  isRequestAdminAuthorized,
} from "@/lib/supabase/server";
import { getUserPromptsTodayCount } from "@/lib/ai/guard";

export async function GET(req: NextRequest) {
  const handle = req.nextUrl.searchParams.get("handle")?.trim();
  const tz = req.nextUrl.searchParams.get("tz")?.trim() || "Asia/Kolkata";
  if (!handle) {
    return NextResponse.json({ exists: false }, { status: 400 });
  }

  // Protect PII: only the authenticated owner (signed HttpOnly cookie) or an admin may read account status
  const sessionHandle = getAuthenticatedUserHandle(req);
  const isAdmin = isRequestAdminAuthorized(req);
  if (!isAdmin && sessionHandle !== handle.toLowerCase()) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ exists: true, enforce: false });
  }

  try {
    const { data, error } = await supabase
      .from("cf_sync_cache")
      .select("profile_json")
      .eq("cf_handle", handle.toLowerCase())
      .maybeSingle();

    if (error) {
      return NextResponse.json({ exists: true, enforce: false });
    }

    if (!data?.profile_json) {
      return NextResponse.json({
        exists: false,
        enforce: true,
        isVerified: false,
        suspended: false,
      });
    }

    const prof = data.profile_json as Record<string, unknown>;
    const meta = (prof.monodotMeta ?? {}) as Record<string, unknown>;

    const promptsToday = await getUserPromptsTodayCount(handle, tz);

    return NextResponse.json(
      {
        exists: true,
        enforce: true,
        isVerified: prof.isVerified !== false,
        suspended: Boolean(meta.suspended),
        suspendedReason:
          typeof meta.suspendedReason === "string" ? meta.suspendedReason : "",
        aiDisabled: Boolean(meta.aiDisabled),
        customDailyLimit:
          typeof meta.customDailyLimit === "number"
            ? meta.customDailyLimit
            : null,
        promptsToday,
        onboardingCompleted:
          typeof meta.onboardingCompleted === "boolean"
            ? meta.onboardingCompleted
            : undefined,
        fullName: typeof prof.fullName === "string" ? prof.fullName : undefined,
        googleEmail:
          typeof prof.googleEmail === "string" ? prof.googleEmail : undefined,
        college: typeof prof.college === "string" ? prof.college : undefined,
        background:
          typeof prof.background === "string" ? prof.background : undefined,
        role: typeof meta.role === "string" ? meta.role : "student",
      },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch {
    return NextResponse.json({ exists: true, enforce: false });
  }
}
