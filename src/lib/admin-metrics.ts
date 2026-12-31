export interface OrderMetricRow {
  id: string;
  total_pkr: number;
  payment_method: string;
  payment_status: string;
  fulfillment_status: string;
  is_test: boolean;
}

export interface RefundMetricRow {
  id: string;
  order_id: string;
  amount_pkr: number;
  status: string;
  is_test: boolean;
}

export interface StoreHealthSummary {
  totalOrders: number;
  activePlacedOrders: number;
  cancelledOrders: number;
  openCodCount: number;
  openCodPkr: number;
  confirmedCollectionsPkr: number;
  confirmedRefundsPkr: number;
  pendingRefundsPkr: number;
  netCollectedPkr: number;
}

/**
 * Pure dashboard accounting helper (Task 4.4).
 * - Delivered-but-uncollected COD orders NEVER count as confirmed collections.
 * - Net collected = confirmed collections (paid/refund_pending/refunded) - reconciled refunds.
 * - Separates real reporting (is_test = false) from demo/test transactions (is_test = true).
 */
export function computeStoreHealthSummary(
  orders: OrderMetricRow[],
  refunds: RefundMetricRow[],
  includeTest: boolean,
): StoreHealthSummary {
  const scopedOrders = orders.filter((o) => Boolean(o.is_test) === includeTest);
  const scopedOrderIds = new Set(scopedOrders.map((o) => o.id));
  const scopedRefunds = refunds.filter(
    (r) => Boolean(r.is_test) === includeTest && scopedOrderIds.has(r.order_id),
  );

  let activePlacedOrders = 0;
  let cancelledOrders = 0;
  let openCodCount = 0;
  let openCodPkr = 0;
  let confirmedCollectionsPkr = 0;

  for (const order of scopedOrders) {
    if (order.fulfillment_status === "cancelled") {
      cancelledOrders += 1;
    } else {
      activePlacedOrders += 1;
    }

    const isCollected =
      order.payment_status === "paid" ||
      order.payment_status === "refund_pending" ||
      order.payment_status === "refunded";

    if (isCollected) {
      confirmedCollectionsPkr += order.total_pkr;
    } else if (
      order.payment_method === "cod" &&
      order.fulfillment_status !== "cancelled"
    ) {
      openCodCount += 1;
      openCodPkr += order.total_pkr;
    }
  }

  let confirmedRefundsPkr = 0;
  let pendingRefundsPkr = 0;
  for (const ref of scopedRefunds) {
    if (ref.status === "reconciled") {
      confirmedRefundsPkr += ref.amount_pkr;
    } else if (ref.status === "pending") {
      pendingRefundsPkr += ref.amount_pkr;
    }
  }

  return {
    totalOrders: scopedOrders.length,
    activePlacedOrders,
    cancelledOrders,
    openCodCount,
    openCodPkr,
    confirmedCollectionsPkr,
    confirmedRefundsPkr,
    pendingRefundsPkr,
    netCollectedPkr: confirmedCollectionsPkr - confirmedRefundsPkr,
  };
}
