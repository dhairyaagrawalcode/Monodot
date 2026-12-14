import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdmin,
  isRequestAdminAuthorized,
} from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json(
      { connected: false, reason: "Missing Supabase env vars" },
      { status: 503 }
    );
  }

  const startedAt = Date.now();
  const [cacheRes, ticketsRes] = await Promise.all([
    supabase
      .from("cf_sync_cache")
      .select("cf_handle", { count: "exact" })
      .limit(1),
    supabase
      .from("support_tickets")
      .select("id", { count: "exact" })
      .limit(1),
  ]);

  const error = cacheRes.error || ticketsRes.error;
  if (error) {
    return NextResponse.json(
      {
        connected: false,
        latencyMs: Date.now() - startedAt,
        error: error.message || error.code || `HTTP ${cacheRes.status || ticketsRes.status}`,
        hint: error.hint || undefined,
        status: cacheRes.status || ticketsRes.status,
      },
      { status: 500 }
    );
  }

  return NextResponse.json({
    connected: true,
    latencyMs: Date.now() - startedAt,
    counts: {
      cachedHandles: cacheRes.count ?? 0,
      supportTickets: ticketsRes.count ?? 0,
    },
  });
}
