import { getSupabaseAdmin } from "@/lib/supabase/server";

export type TelemetryCategory =
  | "ai_prompt"
  | "cf_sync"
  | "optimize"
  | "onboarding"
  | "user"
  | "ai"
  | "library"
  | "preset"
  | "flag"
  | "system";

/**
 * Non-blocking Postgres telemetry & audit logger.
 * Writes real events to `admin_audit_logs` without delaying user responses.
 */
export async function logPlatformEvent(opts: {
  actor: string;
  category: TelemetryCategory;
  action: string;
  detail: string | Record<string, unknown>;
}) {
  const supabase = getSupabaseAdmin();
  if (!supabase) return;

  try {
    const detailStr =
      typeof opts.detail === "string"
        ? opts.detail
        : JSON.stringify(opts.detail);

    await supabase.from("admin_audit_logs").insert({
      actor_email: opts.actor.slice(0, 120),
      category: opts.category,
      action: opts.action.slice(0, 120),
      detail: detailStr.slice(0, 2000),
    });
  } catch {
    // Non-fatal: telemetry must never break user flows
  }
}
