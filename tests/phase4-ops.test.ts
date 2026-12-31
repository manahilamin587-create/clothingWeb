import { describe, expect, it } from "vitest";
import { computeStoreHealthSummary } from "@/lib/admin-metrics";
import { previewInventoryCsv } from "@/lib/inventory-import";
import {
  checkRateLimit,
  isSyntheticDemoEmail,
  pktInputToUtcIso,
  utcIsoToPktInput,
  validateProductImageSpec,
  verifySameOrigin,
} from "@/lib/request-guard";

describe("Phase 4 store health accounting (Task 4.4)", () => {
  it("keeps delivered-but-uncollected COD at PKR 0 cash and computes 6,010 - 1,000 = 5,010 net collected", () => {
    const orders = [
      {
        id: "o1",
        total_pkr: 6010,
        payment_method: "cod",
        payment_status: "paid",
        fulfillment_status: "delivered",
        is_test: true,
      },
      {
        id: "o2",
        total_pkr: 4400,
        payment_method: "cod",
        payment_status: "unpaid",
        fulfillment_status: "delivered",
        is_test: true,
      },
      {
        id: "o3",
        total_pkr: 3500,
        payment_method: "online_sim",
        payment_status: "pending",
        fulfillment_status: "placed",
        is_test: true,
      },
      {
        id: "real1",
        total_pkr: 9000,
        payment_method: "cod",
        payment_status: "paid",
        fulfillment_status: "delivered",
        is_test: false,
      },
    ];

    const refunds = [
      {
        id: "r1",
        order_id: "o1",
        amount_pkr: 1000,
        status: "reconciled",
        is_test: true,
      },
      {
        id: "r2",
        order_id: "o1",
        amount_pkr: 500,
        status: "pending",
        is_test: true,
      },
    ];

    const testSummary = computeStoreHealthSummary(orders, refunds, true);
    expect(testSummary.activePlacedOrders).toBe(3);
    expect(testSummary.openCodCount).toBe(1);
    expect(testSummary.openCodPkr).toBe(4400);
    expect(testSummary.confirmedCollectionsPkr).toBe(6010);
    expect(testSummary.confirmedRefundsPkr).toBe(1000);
    expect(testSummary.pendingRefundsPkr).toBe(500);
    expect(testSummary.netCollectedPkr).toBe(5010);

    // Real reporting stays completely separated from demo/test transactions
    const realSummary = computeStoreHealthSummary(orders, refunds, false);
    expect(realSummary.activePlacedOrders).toBe(1);
    expect(realSummary.confirmedCollectionsPkr).toBe(9000);
    expect(realSummary.netCollectedPkr).toBe(9000);
  });
});

describe("Phase 4 preview-only CSV import validation (Task 4.2)", () => {
  it("detects duplicate SKUs, negative stock, and invalid price without writing to DB", () => {
    const csv = [
      "sku,stock,price_pkr",
      "LP01-IND-M,5,3200",
      "LP01-IND-M,4,3200",
      "LP99-NEW-S,-2,3000",
      "LP98-NEW-M,3,abc",
      "LP97-NEW-L,6,4100",
    ].join("\n");

    const result = previewInventoryCsv(csv, new Set(["LP01-IND-M"]));
    expect(result.wroteToDatabase).toBe(false);
    expect(result.totalRows).toBe(5);
    expect(result.validCount).toBe(2);
    expect(result.errorCount).toBe(3);
    expect(result.issues[0]?.message).toContain("Duplicate SKU");
    expect(result.issues[1]?.message).toContain("cannot be negative");
    expect(result.issues[2]?.message).toContain("positive integer PKR");
  });
});

describe("Phase 4 security, PKT timezone, and media guards (Tasks 4.1, 4.3, 4.8, 4.9)", () => {
  it("converts PKT (UTC+5) datetime-local input to UTC ISO and back cleanly", () => {
    const utc = pktInputToUtcIso("2026-12-31T23:30");
    expect(utc).toBe("2026-12-31T18:30:00.000Z");
    expect(utcIsoToPktInput(utc)).toBe("2026-12-31T23:30");
  });

  it("validates image paths, extensions, file size, and dimensions", () => {
    expect(
      validateProductImageSpec({
        path: "/images/products/noor-indigo.svg",
        mimeType: "image/svg+xml",
        sizeBytes: 12_000,
        width: 800,
        height: 1000,
      }).ok,
    ).toBe(true);

    expect(
      validateProductImageSpec({
        path: "/images/products/script.exe",
      }).ok,
    ).toBe(false);

    expect(
      validateProductImageSpec({
        path: "/images/products/huge.png",
        sizeBytes: 5 * 1024 * 1024,
      }).ok,
    ).toBe(false);

    expect(
      validateProductImageSpec({
        path: "/images/products/tiny.webp",
        width: 100,
        height: 100,
      }).ok,
    ).toBe(false);
  });

  it("enforces same-origin, rate limits, and synthetic demo email policy", () => {
    const okReq = new Request("http://127.0.0.1:3100/api/orders", {
      headers: {
        host: "127.0.0.1:3100",
        origin: "http://127.0.0.1:3100",
      },
    });
    expect(verifySameOrigin(okReq)).toBe(true);

    const badReq = new Request("http://127.0.0.1:3100/api/orders", {
      headers: {
        host: "127.0.0.1:3100",
        origin: "https://evil.example",
      },
    });
    expect(verifySameOrigin(badReq)).toBe(false);

    const key = `test-rate-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60_000).allowed).toBe(false);

    expect(isSyntheticDemoEmail("demo-buyer@loomdemo.test")).toBe(true);
    expect(isSyntheticDemoEmail("real.person@gmail.com")).toBe(false);
  });
});
