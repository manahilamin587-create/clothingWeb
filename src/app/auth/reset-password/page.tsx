import type { Metadata } from "next";
import Link from "next/link";
import { ResetPasswordForm } from "@/components/auth-forms";
import { isPublicDemoStrict } from "@/lib/request-guard";

export const metadata: Metadata = {
  title: "Reset Password",
  description: "Request a password reset link for your Loom & Petal account.",
  robots: { index: false, follow: false },
};

export default function ResetPasswordPage() {
  const publicDemoLocked = isPublicDemoStrict();

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="rounded-2xl border border-hairline bg-cream p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          Account Recovery
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
          Reset password
        </h1>

        {publicDemoLocked ? (
          <div className="mt-4 space-y-4">
            <div
              role="status"
              className="rounded-xl border border-plum/30 bg-blush/70 p-4 text-sm text-ink"
            >
              Password reset email delivery is disabled on this public preview.
              Explore the storefront and guest checkout without signing in.
            </div>
            <Link
              href="/shop"
              className="inline-flex h-11 w-full items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover"
            >
              Continue Shopping →
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              Enter your email address to receive a password reset link.
            </p>
            <div className="mt-6">
              <ResetPasswordForm />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
