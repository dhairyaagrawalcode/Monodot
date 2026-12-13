import { NextResponse } from "next/server";
import { ADMIN_COOKIE_NAME } from "../route";

/**
 * Dedicated endpoint for `navigator.sendBeacon("/api/admin/auth/lock")`
 * triggered on tab close (`pagehide`), immediately revoking the Admin session cookie.
 */
export async function POST() {
  const res = NextResponse.json(
    { locked: true },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
  res.cookies.set(ADMIN_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
  return res;
}
