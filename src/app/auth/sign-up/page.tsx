import type { Metadata } from "next";
import Link from "next/link";
import { SignUpForm } from "@/components/auth-forms";
import { isPublicDemoStrict } from "@/lib/request-guard";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a Loom & Petal customer account.",
  robots: { index: false, follow: false },
};

export default function SignUpPage() {
  const publicDemoLocked = isPublicDemoStrict();

  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="rounded-2xl border border-hairline bg-cream p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          Account
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
          Create account
        </h1>

        {publicDemoLocked ? (
          <div className="mt-4 space-y-4">
            <div
              role="status"
              className="rounded-xl border border-plum/30 bg-blush/70 p-4 text-sm text-ink"
            >
              Public account registration is disabled on this public preview so
              no visitor personal information is collected. You can test the
              full storefront and Cash on Delivery checkout as a guest using
              sample data.
            </div>
            <Link
              href="/shop"
              className="inline-flex h-11 w-full items-center justify-center rounded-md bg-plum px-5 text-sm font-semibold text-ivory hover:bg-plum-hover"
            >
              Continue as Guest Shopper →
            </Link>
          </div>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              Save your favorites and view your order history across devices.
            </p>
            <div className="mt-6">
              <SignUpForm />
            </div>
          </>
        )}
      </div>
    </div>
  );
}
