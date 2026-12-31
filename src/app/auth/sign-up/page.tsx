import type { Metadata } from "next";
import { SignUpForm } from "@/components/auth-forms";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a Loom & Petal customer account.",
};

export default function SignUpPage() {
  return (
    <div className="mx-auto max-w-md px-4 py-10 sm:py-14">
      <div className="rounded-2xl border border-hairline bg-cream p-6 sm:p-8">
        <p className="font-mono text-xs uppercase tracking-[0.16em] text-muted">
          Account
        </p>
        <h1 className="mt-1 font-serif text-3xl font-semibold text-plum">
          Create account
        </h1>
        <p className="mt-2 text-sm text-muted">
          Save your favorites and view your order history across devices.
        </p>
        <div className="mt-6">
          <SignUpForm />
        </div>
      </div>
    </div>
  );
}
