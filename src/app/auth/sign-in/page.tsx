import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth-forms";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your Loom & Petal account.",
};

async function SignInContent({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const params = await searchParams;
  const nextPath = typeof params.next === "string" ? params.next : "/account";
  const initialError =
    params.error === "auth_callback_failed"
      ? "Your sign-in link expired or could not be verified. Please try again."
      : undefined;

  return <SignInForm nextPath={nextPath} initialError={initialError} />;
}

export default function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="rounded-2xl border border-hairline bg-cream p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          Account
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
          Sign in
        </h1>
        <p className="mt-2 text-sm text-muted">
          Access saved items and order history. Browsing and guest checkout
          never require an account.
        </p>
        <div className="mt-6">
          <Suspense fallback={<div className="h-44 animate-pulse rounded bg-ivory" />}>
            <SignInContent searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
