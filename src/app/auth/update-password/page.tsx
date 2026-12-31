import type { Metadata } from "next";
import { Suspense } from "react";
import { UpdatePasswordForm } from "@/components/auth-forms";
import { requireCustomer } from "@/lib/auth";

export const metadata: Metadata = {
  title: "Update Password",
  description: "Set a new password for your Loom & Petal account.",
};

async function UpdatePasswordGuard() {
  await requireCustomer();
  return <UpdatePasswordForm />;
}

export default function UpdatePasswordPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="rounded-2xl border border-hairline bg-cream p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          Account Security
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
          Choose a new password
        </h1>
        <p className="mt-2 text-sm text-muted">
          Set a new password for your verified account.
        </p>
        <div className="mt-6">
          <Suspense fallback={<div className="h-32 animate-pulse rounded bg-ivory" />}>
            <UpdatePasswordGuard />
          </Suspense>
        </div>
      </div>
    </div>
  );
}
