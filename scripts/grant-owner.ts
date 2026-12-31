import path from "node:path";
import dotenv from "dotenv";
import { createClient } from "@supabase/supabase-js";

dotenv.config({ path: path.resolve(process.cwd(), ".env.local"), quiet: true });

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function main() {
  const args = process.argv.slice(2);
  const emitSql = args.includes("--emit-sql");
  const userId = args.find((a) => !a.startsWith("--"));

  if (!userId || !UUID_RE.test(userId)) {
    console.error(
      "Usage: npm run staff:grant-owner -- <verified-auth-user-uuid> [--emit-sql]",
    );
    process.exit(1);
  }

  if (emitSql) {
    process.stdout.write(
      `INSERT INTO public.staff_members (user_id, role)\n` +
        `SELECT id, 'owner' FROM auth.users WHERE id = '${userId}' AND email_confirmed_at IS NOT NULL\n` +
        `ON CONFLICT (user_id) DO UPDATE SET role = 'owner';\n`,
    );
    return;
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) {
    throw new Error(
      "Missing NEXT_PUBLIC_SUPABASE_URL or SUPABASE_SERVICE_ROLE_KEY in .env.local.",
    );
  }

  const admin = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: userRes, error: userErr } =
    await admin.auth.admin.getUserById(userId);
  if (userErr || !userRes?.user) {
    throw new Error(
      `Cannot verify account ${userId}: ${userErr?.message ?? "user not found"}`,
    );
  }
  if (!userRes.user.email_confirmed_at) {
    throw new Error(
      `Refusing to grant owner role: account ${userId} has not confirmed its email yet.`,
    );
  }

  const { error: upsertErr } = await admin
    .from("staff_members")
    .upsert({ user_id: userId, role: "owner" }, { onConflict: "user_id" });

  if (upsertErr) {
    throw new Error(`Failed to grant owner membership: ${upsertErr.message}`);
  }

  console.log(`Granted 'owner' role in public.staff_members to ${userId}.`);
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : String(err));
  process.exit(1);
});
