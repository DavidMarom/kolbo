import { beforeEach, expect, test } from "vitest";
import { listLowStock } from "@/catalog/low-stock";
import { createProduct } from "@/catalog/products";
import { getDb } from "@/db";
import { orders } from "@/db/schema";
import { getSales, listOrdersToFulfill } from "@/orders/sales";
import { resetDb } from "./db";

beforeEach(resetDb);

async function addOrder(total: number, values: Partial<typeof orders.$inferInsert> = {}) {
  const [order] = await getDb()
    .insert(orders)
    .values({
      customerName: "ישראל ישראלי",
      customerPhone: "0501234567",
      customerEmail: "customer@example.com",
      shippingMethodName: "איסוף עצמי",
      isSelfPickup: true,
      linesTotal: total,
      shippingPrice: 0,
      total,
      ...values,
    })
    .returning();
  return order!;
}
const paid = (at: string) => ({ status: "paid", paidAt: new Date(at) }) as const;

test("with no Orders the sales are zero", async () => {
  const none = { count: 0, total: 0 };
  expect(await getSales()).toEqual({ today: none, week: none, month: none });
});

test("sales count from midnight, Sunday and the 1st, in Israel time", async () => {
  // Wednesday 2027-01-13, 01:00 in Israel, which is still Tuesday in UTC.
  const now = new Date("2027-01-12T23:00:00Z");
  await addOrder(1, paid("2027-01-12T22:00:00Z")); // Wednesday 00:00
  await addOrder(10, paid("2027-01-12T21:59:59Z")); // Tuesday 23:59
  await addOrder(100, paid("2027-01-09T22:00:00Z")); // Sunday 00:00
  await addOrder(1000, paid("2027-01-09T21:59:59Z")); // Saturday 23:59
  await addOrder(10000, paid("2026-12-31T22:00:00Z")); // The 1st, 00:00
  await addOrder(100000, paid("2026-12-31T21:59:59Z")); // The last moment of December
  expect(await getSales(now)).toEqual({
    today: { count: 1, total: 1 },
    week: { count: 3, total: 111 },
    month: { count: 5, total: 11111 },
  });
});

test("a week that began last month counts in full, also on a Sunday in summer time", async () => {
  await addOrder(1, paid("2027-07-31T21:00:00Z")); // Sunday, August 1, 00:00
  await addOrder(10, paid("2027-07-31T20:59:59Z")); // Saturday
  expect(await getSales(new Date("2027-08-01T09:00:00Z"))).toMatchObject({
    today: { total: 1 },
    week: { total: 1 },
    month: { total: 1 },
  });
  await addOrder(100, paid("2027-08-29T09:00:00Z")); // Sunday, August 29
  expect(await getSales(new Date("2027-09-01T09:00:00Z"))).toMatchObject({
    week: { total: 100 },
    month: { total: 0 },
  });
});

test("only Orders that are Paid or Fulfilled are sales, and only Paid ones wait", async () => {
  const at = new Date("2027-01-13T10:00:00Z");
  const second = await addOrder(1, { status: "paid", paidAt: at });
  const first = await addOrder(10, { status: "paid", paidAt: new Date(at.getTime() - 1) });
  await addOrder(100, { status: "fulfilled", paidAt: at, fulfilledAt: at });
  await addOrder(1000);
  const cancelled = { status: "cancelled", cancelledAt: at } as const;
  await addOrder(10000, { ...cancelled, cancellationReason: "merchant", paidAt: at });
  await addOrder(100000, { ...cancelled, cancellationReason: "abandoned" });

  expect((await getSales(at)).today).toEqual({ count: 3, total: 111 });
  const waiting = await listOrdersToFulfill(10);
  expect(waiting.total).toBe(2);
  expect(waiting.orders.map(({ id }) => id)).toEqual([first.id, second.id]);
  expect(await listOrdersToFulfill(1)).toMatchObject({ orders: [{ id: first.id }], total: 2 });
});

test("Variants that run out come first, then the ones that are Out of Stock", async () => {
  const details = { description: "", slug: undefined, categoryIds: [] };
  const variant = { price: 5000, compareAtPrice: null };
  const option = (name: string, ...values: string[]) => ({
    name,
    values: values.map((value) => ({ value })),
  });
  await createProduct({
    ...details,
    name: "חולצה",
    variant,
    stock: {
      options: [option("צבע", "אדום"), option("מידה", "S", "M", "L", "XL")],
      stocks: [0, 3, 4, null],
    },
  });
  await createProduct({ ...details, name: "כובע", variant: { ...variant, stock: 1 } });

  const { variants, low, outOfStock } = await listLowStock(10);
  expect({ low, outOfStock }).toEqual({ low: 2, outOfStock: 1 });
  expect(variants.map(({ productName, name, stock }) => [productName, name, stock])).toEqual([
    ["כובע", "", 1],
    ["חולצה", "אדום / M", 3],
    ["חולצה", "אדום / S", 0],
  ]);
  expect(await listLowStock(1)).toMatchObject({ variants: [{ stock: 1 }], low: 2, outOfStock: 1 });
});
