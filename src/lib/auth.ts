import { redirect } from "next/navigation";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export interface AuthenticatedUser {
  id: string;
  email: string;
}

export interface StaffSession {
  user: AuthenticatedUser;
  role: "owner" | "staff";
}

/**
 * Validates the current identity against Supabase Auth on the server.
 * Always calls auth.getUser() rather than trusting unverified cookie session data.
 */
export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return null;
  }

  return { id: user.id, email: user.email };
}

export async function requireCustomer(): Promise<AuthenticatedUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect("/auth/sign-in?next=/account");
  }
  return user;
}

/**
 * Checks server-managed public.staff_members for the verified auth user.
 * Denies by default if unauthenticated or not listed in staff_members.
 */
export async function getStaffSession(): Promise<StaffSession | null> {
  const supabase = await createServerSupabaseClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user || !user.email) {
    return null;
  }

  const { data: membership, error: staffError } = await supabase
    .from("staff_members")
    .select("role")
    .eq("user_id", user.id)
    .maybeSingle();

  if (
    staffError ||
    !membership ||
    (membership.role !== "owner" && membership.role !== "staff")
  ) {
    return null;
  }

  return {
    user: { id: user.id, email: user.email },
    role: membership.role,
  };
}

export async function requireStaffPage(): Promise<StaffSession> {
  const staff = await getStaffSession();
  if (!staff) {
    const user = await getCurrentUser();
    if (!user) {
      redirect("/auth/sign-in?next=/admin");
    }
    redirect("/account?error=admin_denied");
  }
  return staff;
}
