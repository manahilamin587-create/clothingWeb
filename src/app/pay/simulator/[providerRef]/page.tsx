import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PaymentSimulatorClient } from "@/components/payment-simulator-client";
import { isSimulatorAllowed } from "@/lib/checkout-security";

export const metadata: Metadata = {
  title: "Simulated Test Payment",
  robots: { index: false, follow: false },
};

export default async function PaymentSimulatorPage({
  params,
  searchParams,
}: {
  params: Promise<{ providerRef: string }>;
  searchParams: Promise<{ token?: string; order?: string; amount?: string }>;
}) {
  if (!isSimulatorAllowed()) {
    notFound();
  }

  const [{ providerRef }, query] = await Promise.all([params, searchParams]);
  const amountPkr =
    query.amount && /^\d+$/.test(query.amount) ? Number(query.amount) : 0;

  return (
    <PaymentSimulatorClient
      providerRef={providerRef}
      orderNumber={query.order ?? "DEMO"}
      amountPkr={amountPkr}
      trackingToken={query.token}
    />
  );
}
