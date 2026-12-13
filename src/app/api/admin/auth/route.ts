import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";

export const ADMIN_COOKIE_NAME = "monodot_admin_session";
const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

interface AttemptRecord {
  count: number;
  lockedUntil: number;
}

declare global {
  var __monodotAdminAttempts: Map<string, AttemptRecord> | undefined;
}

function getAttemptStore(): Map<string, AttemptRecord> {
  if (!globalThis.__monodotAdminAttempts) {
    globalThis.__monodotAdminAttempts = new Map();
  }
  return globalThis.__monodotAdminAttempts;
}

function getClientIp(req: NextRequest): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  const realIp = req.headers.get("x-real-ip");
  if (realIp) return realIp.trim();
  return "local";
}

function computeSessionToken(secret: string): string {
  return crypto
    .createHmac("sha256", secret)
    .update("monodot-admin-v1-authorized")
    .digest("hex");
}

function timingSafeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function noStoreJson(body: unknown, status = 200) {
  return NextResponse.json(body, {
    status,
    headers: { "Cache-Control": "no-store, max-age=0" },
  });
}

export async function GET(req: NextRequest) {
  const adminKey = (process.env.MONODOT_ADMIN_KEY || process.env.ARENA_ADMIN_KEY)?.trim();
  if (!adminKey) {
    return noStoreJson({ authorized: false, enabled: false }, 403);
  }

  const cookieVal = req.cookies.get(ADMIN_COOKIE_NAME)?.value ?? "";
  const expected = computeSessionToken(adminKey);
  const authorized =
    cookieVal.length > 0 && timingSafeEqualStr(cookieVal, expected);

  return noStoreJson(
    { authorized, enabled: true },
    authorized ? 200 : 401
  );
}

export async function POST(req: NextRequest) {
  const adminKey = (process.env.MONODOT_ADMIN_KEY || process.env.ARENA_ADMIN_KEY)?.trim();
  if (!adminKey) {
    return noStoreJson(
      {
        authorized: false,
        enabled: false,
        error: "Admin access is disabled.",
      },
      403
    );
  }

  const ip = getClientIp(req);
  const store = getAttemptStore();
  const now = Date.now();
  const existing = store.get(ip);

  if (existing && existing.lockedUntil > now) {
    const minsLeft = Math.ceil((existing.lockedUntil - now) / 60000);
    return noStoreJson(
      {
        authorized: false,
        error: `Too many failed attempts. Locked for ${minsLeft} more ${
          minsLeft === 1 ? "minute" : "minutes"
        }.`,
      },
      429
    );
  }

  try {
    const body = await req.json();
    const submitted = typeof body?.key === "string" ? body.key.trim() : "";

    if (!submitted || !timingSafeEqualStr(submitted, adminKey)) {
      const nextCount = (existing?.count ?? 0) + 1;
      const lockedUntil =
        nextCount >= MAX_FAILED_ATTEMPTS ? now + LOCKOUT_WINDOW_MS : 0;
      store.set(ip, { count: nextCount, lockedUntil });

      const remaining = Math.max(0, MAX_FAILED_ATTEMPTS - nextCount);
      return noStoreJson(
        {
          authorized: false,
          error:
            remaining > 0
              ? `Invalid admin key (${remaining} ${
                  remaining === 1 ? "attempt" : "attempts"
                } left before 15m lockout).`
              : "Too many failed attempts. Locked for 15 minutes.",
        },
        remaining > 0 ? 401 : 429
      );
    }

    // Success -> clear failed attempts and issue a true Session Cookie (no maxAge -> cleared on browser close)
    store.delete(ip);
    const res = noStoreJson({ authorized: true, enabled: true }, 200);
    res.cookies.set(ADMIN_COOKIE_NAME, computeSessionToken(adminKey), {
      httpOnly: true,
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
    return res;
  } catch {
    return noStoreJson({ authorized: false, error: "Invalid request." }, 400);
  }
}

export async function DELETE() {
  const res = noStoreJson({ authorized: false }, 200);
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
