import crypto from "crypto";
import { createClient, SupabaseClient } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";
import { AdminConfig } from "@/types/monodot";

const ADMIN_COOKIE_NAME = "monodot_admin_session";
export const USER_COOKIE_NAME = "monodot_user_session";

declare global {
  var __monodotSupabaseAdmin: SupabaseClient | undefined;
  var __monodotAdminConfigCache:
    | { config: Partial<AdminConfig>; fetchedAt: number }
    | undefined;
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

function getSigningSecret(): string {
  return (
    process.env.MONODOT_SESSION_SECRET?.trim() ||
    process.env.MONODOT_ADMIN_KEY?.trim() ||
    process.env.ARENA_ADMIN_KEY?.trim() ||
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    "monodot-dev-fallback-secret"
  );
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Shared server-side Admin HttpOnly session verification helper.
 */
export function isRequestAdminAuthorized(req: NextRequest): boolean {
  const adminKey = (
    process.env.MONODOT_ADMIN_KEY || process.env.ARENA_ADMIN_KEY
  )?.trim();
  if (!adminKey) return false;
  const cookieVal = req.cookies.get(ADMIN_COOKIE_NAME)?.value ?? "";
  if (!cookieVal) return false;

  const expected = crypto
    .createHmac("sha256", adminKey)
    .update("monodot-admin-v1-authorized")
    .digest("hex");

  return timingSafeEqualStr(cookieVal, expected);
}

/**
 * Signed HttpOnly User Session Cookie (proves Codeforces handle ownership server-side).
 */
export function createUserSessionToken(handle: string): string {
  const clean = handle.trim().toLowerCase();
  const issuedAt = Math.floor(Date.now() / 1000);
  const payload = `${clean}|${issuedAt}`;
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`monodot-user-v1:${payload}`)
    .digest("hex");
  return `${payload}|${sig}`;
}

export function getAuthenticatedUserHandle(req: NextRequest): string | null {
  const raw = req.cookies.get(USER_COOKIE_NAME)?.value ?? "";
  if (!raw) return null;
  const parts = raw.split("|");
  if (parts.length !== 3) return null;
  const [handle, issuedAtStr, sig] = parts;
  if (!handle || !issuedAtStr || !sig) return null;
  const issuedAt = Number(issuedAtStr);
  if (!Number.isFinite(issuedAt)) return null;
  // Session valid for 30 days
  const ageSec = Math.floor(Date.now() / 1000) - issuedAt;
  if (ageSec < -60 || ageSec > 30 * 24 * 3600) return null;

  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`monodot-user-v1:${handle}|${issuedAtStr}`)
    .digest("hex");

  if (!timingSafeEqualStr(sig, expected)) return null;
  return handle;
}

export function setUserSessionCookie(res: NextResponse, handle: string) {
  res.cookies.set(USER_COOKIE_NAME, createUserSessionToken(handle), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 30 * 24 * 3600,
  });
}

export function clearUserSessionCookie(res: NextResponse) {
  res.cookies.set(USER_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

/**
 * Server-signed Codeforces verification challenge (prevents token forgery).
 */
export function createCFVerifyChallenge(): {
  token: string;
  challenge: string;
  expiresInSeconds: number;
} {
  const randomSuffix = crypto.randomBytes(4).toString("hex");
  const token = `monodot-verify-${randomSuffix}`;
  const expiresAt = Date.now() + 15 * 60 * 1000; // 15 min
  const payload = `${token}|${expiresAt}`;
  const sig = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`monodot-cf-challenge:${payload}`)
    .digest("hex");
  return {
    token,
    challenge: `${payload}|${sig}`,
    expiresInSeconds: 15 * 60,
  };
}

export function verifyCFVerifyChallenge(
  token: string,
  challenge: string
): boolean {
  const cleanToken = token.trim();
  if (!/^monodot-verify-[a-f0-9]{8}$/i.test(cleanToken)) return false;
  if (!challenge) return false;
  const parts = challenge.trim().split("|");
  if (parts.length !== 3) return false;
  const [chalToken, expStr, sig] = parts;
  if (chalToken !== cleanToken) return false;
  const expiresAt = Number(expStr);
  if (!Number.isFinite(expiresAt) || Date.now() > expiresAt) return false;

  const expected = crypto
    .createHmac("sha256", getSigningSecret())
    .update(`monodot-cf-challenge:${chalToken}|${expStr}`)
    .digest("hex");
  return timingSafeEqualStr(sig, expected);
}

/**
 * Read persisted AdminConfig from Supabase `public.admin_config` (15s cache).
 */
export async function getPersistedAdminConfig(
  forceFresh = false
): Promise<Partial<AdminConfig>> {
  const cached = globalThis.__monodotAdminConfigCache;
  if (!forceFresh && cached && Date.now() - cached.fetchedAt < 15_000) {
    return cached.config;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) return cached?.config ?? {};

  try {
    const { data, error } = await supabase
      .from("admin_config")
      .select("config")
      .eq("id", 1)
      .maybeSingle();

    if (!error && data?.config && typeof data.config === "object") {
      const cfg = data.config as Partial<AdminConfig>;
      globalThis.__monodotAdminConfigCache = {
        config: cfg,
        fetchedAt: Date.now(),
      };
      return cfg;
    }
  } catch {}
  return cached?.config ?? {};
}

export function invalidateAdminConfigCache() {
  globalThis.__monodotAdminConfigCache = undefined;
}
