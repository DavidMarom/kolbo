import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { findPendingOrder } from "@/checkout/orders";
import { getDb } from "@/db";
import { orderLines, orders } from "@/db/schema";
import { abandonOverdueOrders } from "@/orders/abandon";
import { findOrder, fulfillOrder, listOrders, ORDERS_PER_PAGE } from "@/orders/orders";
import { resetDb } from "./db";

const db = getDb();

beforeEach(resetDb);

const checkout = {
  customerName: "ישראל ישראלי",
  customerPhone: "0501234567",
  customerEmail: "customer@example.com",
  shippingMethodName: "איסוף עצמי",
  isSelfPickup: true,
  linesTotal: 5000,
  shippingPrice: 0,
  total: 5000,
};
const paid = { status: "paid", paidAt: new Date() } as const;
const ago = (hours: number, minutes = 0) =>
  new Date(Date.now() - (hours * 60 + minutes) * 60 * 1000);

async function addOrder(values: Partial<typeof orders.$inferInsert> = {}) {
  const [order] = await db
    .insert(orders)
    .values({ ...checkout, ...values })
    .returning();
  return order!;
}

const stored = async (id: string) =>
  (await db.select().from(orders).where(eq(orders.id, id)))[0]!;

test("only Orders unpaid for 24 hours are Abandoned", async () => {
  const overdue = await addOrder({ createdAt: ago(24, 1) });
  const recent = await addOrder({ createdAt: ago(23, 59) });
  const oldPaid = await addOrder({ ...paid, createdAt: ago(100) });

  expect(await abandonOverdueOrders()).toBe(1);
  expect(await stored(overdue.id)).toMatchObject({
    status: "cancelled",
    cancellationReason: "abandoned",
    cancelledAt: expect.any(Date),
    customerName: "ישראל ישראלי",
  });
  expect(await stored(recent.id)).toEqual(recent);
  expect(await stored(oldPaid.id)).toEqual(oldPaid);
  expect(await abandonOverdueOrders()).toBe(0);
});

test("an overdue Order can't be paid or changed, even before it's cancelled", async () => {
  const overdue = await addOrder({ createdAt: ago(24, 1) });
  const recent = await addOrder({ createdAt: ago(23, 59) });
  expect(await findPendingOrder(overdue.id)).toBeUndefined();
  expect(await findPendingOrder(recent.id)).toBeDefined();
});

test("the Merchant never sees an overdue Order as waiting for payment", async () => {
  const { id } = await addOrder({ createdAt: ago(25) });
  expect((await listOrders("pending_payment", 1)).orders).toEqual([]);
  await db
    .update(orders)
    .set({ status: "pending_payment", cancellationReason: null, cancelledAt: null })
    .where(eq(orders.id, id));
  expect(await findOrder(id)).toMatchObject({ status: "cancelled" });
});

test("Orders are listed newest first, by status and in pages", async () => {
  await db.insert(orders).values(Array.from({ length: ORDERS_PER_PAGE }, () => checkout));
  const last = await addOrder(paid);

  const first = await listOrders(undefined, 1);
  expect(first.orders).toHaveLength(ORDERS_PER_PAGE);
  expect(first.orders[0]!.id).toBe(last.id);
  expect(first.counts).toEqual({
    pending_payment: ORDERS_PER_PAGE,
    paid: 1,
    fulfilled: 0,
    cancelled: 0,
  });
  expect((await listOrders(undefined, 2)).orders.map((o) => o.orderNumber)).toEqual([1001]);
  expect((await listOrders("paid", 1)).orders.map(({ id }) => id)).toEqual([last.id]);
  expect((await listOrders("paid", 2)).orders).toEqual([]);
});

test("an Order is found with its lines in order", async () => {
  const { id } = await addOrder();
  const line = { orderId: id, unitPrice: 2500, quantity: 1 };
  await db.insert(orderLines).values([
    { ...line, productName: "שני", position: 1 },
    { ...line, productName: "ראשון", position: 0 },
  ]);
  expect((await findOrder(id))!.lines.map((l) => l.productName)).toEqual(["ראשון", "שני"]);
  expect(await findOrder("bad")).toBeUndefined();
});

test("only a Paid Order can be Fulfilled, and only once", async () => {
  const pending = await addOrder();
  const order = await addOrder(paid);
  const cancelled = await addOrder({
    status: "cancelled",
    cancellationReason: "abandoned",
    cancelledAt: new Date(),
  });

  expect(await fulfillOrder(pending.id)).toBe(false);
  expect(await fulfillOrder(cancelled.id)).toBe(false);
  expect(await fulfillOrder("bad")).toBe(false);
  expect(await fulfillOrder(order.id)).toBe(true);
  const fulfilled = await stored(order.id);
  expect(fulfilled).toMatchObject({ status: "fulfilled", fulfilledAt: expect.any(Date) });
  expect(await fulfillOrder(order.id)).toBe(false);
  expect((await stored(order.id)).fulfilledAt).toEqual(fulfilled.fulfilledAt);
});
