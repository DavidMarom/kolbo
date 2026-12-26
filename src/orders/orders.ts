import { and, asc, count, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { orderLines, orders, type orderStatuses } from "@/db/schema";
import { isUuid } from "@/db/uuid";
import { abandonOverdueOrders } from "./abandon";

export type OrderStatus = (typeof orderStatuses)[number];

export const ORDERS_PER_PAGE = 50;

/**
 * One page of Orders, newest first, with the number of Orders in each status. Overdue Orders are
 * cancelled first, so the Merchant never sees one as still waiting for payment.
 */
export async function listOrders(status: OrderStatus | undefined, page: number) {
  await abandonOverdueOrders();
  const [rows, statusCounts] = await Promise.all([
    getDb()
      .select()
      .from(orders)
      .where(status && eq(orders.status, status))
      .orderBy(desc(orders.orderNumber))
      .limit(ORDERS_PER_PAGE)
      .offset((page - 1) * ORDERS_PER_PAGE),
    getDb().select({ status: orders.status, count: count() }).from(orders).groupBy(orders.status),
  ]);
  const counts: Record<OrderStatus, number> = {
    pending_payment: 0,
    paid: 0,
    fulfilled: 0,
    cancelled: 0,
  };
  for (const row of statusCounts) counts[row.status] = row.count;
  return { orders: rows, counts };
}

/** An Order in any status, with its lines. */
export async function findOrder(id: string) {
  if (!isUuid(id)) return undefined;
  await abandonOverdueOrders();
  return getDb().query.orders.findFirst({
    where: eq(orders.id, id),
    with: { lines: { orderBy: asc(orderLines.position) } },
  });
}

/** Marks a Paid Order as Fulfilled. Returns false, and changes nothing, if it isn't Paid. */
export async function fulfillOrder(id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const fulfilled = await getDb()
    .update(orders)
    .set({ status: "fulfilled", fulfilledAt: new Date() })
    .where(and(eq(orders.id, id), eq(orders.status, "paid")))
    .returning({ id: orders.id });
  return fulfilled.length > 0;
}
