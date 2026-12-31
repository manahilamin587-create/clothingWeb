import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth-forms";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Request a password reset email for your Loom & Petal account.",
};

export default function ResetPasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="rounded-2xl border border-hairline bg-cream p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          Account Recovery
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
          Reset password
        </h1>
        <p className="mt-2 text-sm text-muted">
          Enter your email address and we will send a password reset link.
        </p>
        <div className="mt-6">
          <ResetPasswordForm />
        </div>
        <p className="mt-5 text-center text-sm">
          <Link href="/auth/sign-in" className="font-medium text-plum hover:underline">
            Back to sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
