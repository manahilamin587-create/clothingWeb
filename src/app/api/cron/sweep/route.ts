import crypto from "node:crypto";
import { NextResponse } from "next/server";
import {
  createServiceRoleSupabaseClient,
  hasServiceRoleKey,
} from "@/lib/supabase/admin";

function verifyBearerCronSecret(authHeader: string | null): boolean {
  const secret = process.env.CRON_SECRET?.trim() ?? "";
  if (secret.length < 16 || !authHeader) return false;
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  if (!match) return false;
  const provided = match[1].trim();
  const a = Buffer.from(secret, "utf8");
  const b = Buffer.from(provided, "utf8");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

async function handleScheduledSweep(request: Request) {
  if (!verifyBearerCronSecret(request.headers.get("authorization"))) {
    return NextResponse.json(
      { error: "Unauthorized cron worker request." },
      { status: 401, headers: { "Cache-Control": "no-store" } },
    );
  }

  if (!hasServiceRoleKey()) {
    return NextResponse.json(
      { error: "Server-only SUPABASE_SERVICE_ROLE_KEY is required for scheduled sweeps." },
      { status: 503, headers: { "Cache-Control": "no-store" } },
    );
  }

  const adminSupabase = createServiceRoleSupabaseClient();
  const { data, error } = await adminSupabase.rpc("scheduled_worker_sweep_tx");

  if (error) {
    return NextResponse.json(
      { error: "Scheduled sweep failed." },
      { status: 500, headers: { "Cache-Control": "no-store" } },
    );
  }

  return NextResponse.json(data, {
    status: 200,
    headers: { "Cache-Control": "no-store" },
  });
}

/**
 * Authenticated scheduled worker sweep endpoint.
 * Supports GET (Vercel Cron Jobs) and POST (external schedulers) with `Authorization: Bearer <CRON_SECRET>`.
 */
export async function GET(request: Request) {
  return handleScheduledSweep(request);
}

export async function POST(request: Request) {
  return handleScheduledSweep(request);
}
