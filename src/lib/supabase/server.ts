import crypto from "crypto";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { NextRequest } from "next/server";

const ADMIN_COOKIE_NAME = "monodot_admin_session";

declare global {
  var __monodotSupabaseAdmin: SupabaseClient | undefined;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() &&
      process.env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  );
}

/**
 * Server-only Supabase client using the Service Role key.
 * NEVER import this file in Client Components.
 */
export function getSupabaseAdmin(): SupabaseClient | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!url || !serviceKey) return null;

  if (!globalThis.__monodotSupabaseAdmin) {
    globalThis.__monodotSupabaseAdmin = createClient(url, serviceKey, {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    });
  }
  return globalThis.__monodotSupabaseAdmin;
}

/**
 * Shared server-side Admin HttpOnly session verification helper.
 */
export function isRequestAdminAuthorized(req: NextRequest): boolean {
  const adminKey = (process.env.MONODOT_ADMIN_KEY || process.env.ARENA_ADMIN_KEY)?.trim();
  if (!adminKey) return false;
  const cookieVal = req.cookies.get(ADMIN_COOKIE_NAME)?.value ?? "";
  if (!cookieVal) return false;

  const expected = crypto
    .createHmac("sha256", adminKey)
    .update("monodot-admin-v1-authorized")
    .digest("hex");

  const bufA = Buffer.from(cookieVal);
  const bufB = Buffer.from(expected);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}
