import crypto from "crypto";
import { NextRequest, NextResponse } from "next/server";
import {
  getSupabaseAdmin,
  isRequestAdminAuthorized,
} from "@/lib/supabase/server";

const ALLOWED_CATEGORIES = new Set(["bug", "feature", "sync", "other"]);
const ALLOWED_STATUSES = new Set(["open", "in_progress", "resolved"]);

const TICKET_RATE_WINDOW_MS = 10 * 60 * 1000;
const TICKET_MAX_PER_WINDOW = 5;
declare global {
  var __monodotTicketRate:
    | Map<string, { count: number; resetAt: number }>
    | undefined;
}
function checkTicketRateLimit(req: NextRequest): boolean {
  if (!globalThis.__monodotTicketRate) {
    globalThis.__monodotTicketRate = new Map();
  }
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    req.headers.get("x-real-ip")?.trim() ||
    "local";
  const now = Date.now();
  const rec = globalThis.__monodotTicketRate.get(ip);
  if (!rec || rec.resetAt <= now) {
    globalThis.__monodotTicketRate.set(ip, {
      count: 1,
      resetAt: now + TICKET_RATE_WINDOW_MS,
    });
    return true;
  }
  if (rec.count >= TICKET_MAX_PER_WINDOW) return false;
  rec.count++;
  return true;
}

// GET /api/tickets — Admin only: fetch all support tickets from Postgres
export async function GET(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ tickets: [], storage: "local" });
  }

  const { data, error } = await supabase
    .from("support_tickets")
    .select(
      "id, code, category, subject, description, page_path, cf_handle, email, status, admin_note, created_at"
    )
    .order("created_at", { ascending: false })
    .limit(200);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  const tickets = (data ?? []).map((row) => ({
    id: row.id,
    code: row.code,
    category: row.category,
    subject: row.subject,
    description: row.description,
    pagePath: row.page_path,
    handle: row.cf_handle || "unknown",
    email: row.email || "",
    status: row.status,
    adminNote: row.admin_note || undefined,
    createdAt: row.created_at,
  }));

  return NextResponse.json({ tickets, storage: "supabase" });
}

// POST /api/tickets — Public user issue submission persisted to Postgres
export async function POST(req: NextRequest) {
  try {
    if (!checkTicketRateLimit(req)) {
      return NextResponse.json(
        { error: "Too many tickets submitted recently. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const body = await req.json();
    const category = String(body?.category || "bug").toLowerCase();
    const subject = String(body?.subject || "").trim().slice(0, 140);
    const description = String(body?.description || "").trim().slice(0, 2000);
    const pagePath = String(body?.pagePath || "/coach").trim().slice(0, 120);
    const handle = String(body?.handle || "").trim().slice(0, 64);
    const email = String(body?.email || "").trim().slice(0, 120);
    const code =
      String(body?.code || "").trim().slice(0, 24) ||
      `MD-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;

    if (!subject || !description) {
      return NextResponse.json(
        { error: "Subject and description are required." },
        { status: 400 }
      );
    }

    const safeCategory = ALLOWED_CATEGORIES.has(category) ? category : "other";
    const supabase = getSupabaseAdmin();

    if (!supabase) {
      return NextResponse.json({ ok: true, code, storage: "local" });
    }

    const { data, error } = await supabase
      .from("support_tickets")
      .insert({
        code,
        category: safeCategory,
        subject,
        description,
        page_path: pagePath,
        cf_handle: handle || null,
        email: email || null,
        status: "open",
      })
      .select("id, code, created_at")
      .single();

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({
      ok: true,
      id: data.id,
      code: data.code,
      createdAt: data.created_at,
      storage: "supabase",
    });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : "Failed to save support ticket.";
    return NextResponse.json({ error: message }, { status: 400 });
  }
}

// PATCH /api/tickets — Admin only: update status / adminNote in Postgres
export async function PATCH(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: true, storage: "local" });
  }

  try {
    const body = await req.json();
    const code = String(body?.code || "").trim();
    if (!code) {
      return NextResponse.json({ error: "Missing ticket code." }, { status: 400 });
    }

    const patch: Record<string, unknown> = {};
    if (body?.status && ALLOWED_STATUSES.has(String(body.status))) {
      patch.status = String(body.status);
    }
    if (typeof body?.adminNote === "string") {
      patch.admin_note = body.adminNote.trim().slice(0, 1000);
    }

    const { error } = await supabase
      .from("support_tickets")
      .update(patch)
      .eq("code", code);

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, storage: "supabase" });
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }
}

// DELETE /api/tickets?code=MD-1234 — Admin only
export async function DELETE(req: NextRequest) {
  if (!isRequestAdminAuthorized(req)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    return NextResponse.json({ ok: true, storage: "local" });
  }

  const { searchParams } = new URL(req.url);
  const code = searchParams.get("code")?.trim();
  if (!code) {
    return NextResponse.json({ error: "Missing ticket code." }, { status: 400 });
  }

  const { error } = await supabase
    .from("support_tickets")
    .delete()
    .eq("code", code);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, storage: "supabase" });
}
