import { createHmac } from "node:crypto";
import { eq } from "drizzle-orm";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { getDb } from "@/db";
import { orderLines, orders, payments, products, variants } from "@/db/schema";
import { getOrderPayments, receiveNotification, startPayment } from "@/payments/payments";
import {
  deleteTranzilaSettings,
  findTranzilaConnection,
  saveTranzilaSettings,
} from "@/payments/settings";
import { parsePaymentForm } from "@/payments/settings-input";
import { openPaymentPage, readNotification, readTranzilaEnv } from "@/payments/tranzila";
import { resetDb } from "./db";

const db = getDb();
const api = vi.fn<typeof fetch>();
const today = new Date().toISOString().slice(0, 10);

/** Transactions that Tranzila's API knows, by index. */
let known: Record<string, object>;
const transaction = (index: number, changes: object = {}) => ({
  index: String(index),
  transaction_date: today,
  amount: "5000",
  currency: "1",
  processor_response_code: "000",
  authorization_number: "0012345",
  txn_type: "debit",
  credit_card_token: "secret-token",
  expiration_month: "12",
  ...changes,
});

beforeEach(async () => {
  await resetDb();
  known = { 7: transaction(7) };
  vi.stubEnv("TRANZILA_TERMINAL", "test");
  vi.stubEnv("TRANZILA_APP_KEY", "key");
  vi.stubEnv("TRANZILA_SECRET", "secret");
  vi.stubGlobal("fetch", api);
  vi.spyOn(console, "error").mockImplementation(() => {});
  vi.spyOn(console, "warn").mockImplementation(() => {});
  api.mockReset().mockImplementation(async (_url, init) => {
    const { transaction_index } = JSON.parse(String(init!.body));
    const found = known[transaction_index];
    return Response.json({ transactions: found ? [found] : [] });
  });
});

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function addOrder(values: Partial<typeof orders.$inferInsert> = {}) {
  const [order] = await db
    .insert(orders)
    .values({
      customerName: "ישראל ישראלי",
      customerPhone: "0501234567",
      customerEmail: "customer@example.com",
      shippingMethodName: "איסוף עצמי",
      isSelfPickup: true,
      linesTotal: 5000,
      shippingPrice: 0,
      total: 5000,
      ...values,
    })
    .returning();
  return order!;
}
const stored = async (id: string) => (await db.select().from(orders).where(eq(orders.id, id)))[0]!;
const notify = (paymentId: string, index = "7") =>
  receiveNotification({ paymentId, index, cardLast4: "4242" });

const env = { terminal: "test", appKey: "key", secret: "secret" };
const saved = { terminal: "shop", appKey: "saved-key", secret: "saved-secret" };

test("payment is off until all three values are set in the same place", async () => {
  expect(await findTranzilaConnection()).toEqual({ ...env, source: "env" });
  vi.stubEnv("TRANZILA_SECRET", " ");
  expect(await findTranzilaConnection()).toBeUndefined();
});

test("what the Merchant saves is used instead of the env variables, until it's deleted", async () => {
  expect(await saveTranzilaSettings(saved)).toBe(true);
  expect(await findTranzilaConnection()).toEqual({ ...saved, source: "admin" });

  await notify(await startPayment(await addOrder()));
  const init = api.mock.calls[0]![1]!;
  expect(JSON.parse(String(init.body))).toMatchObject({ terminal_name: "shop" });
  expect(init.headers).toMatchObject({ "X-tranzila-api-app-key": "saved-key" });
  expect((await db.select().from(payments))[0]).toMatchObject({ providerTerminal: "shop" });

  await deleteTranzilaSettings();
  expect(await findTranzilaConnection()).toEqual({ ...env, source: "env" });
});

test("an empty secret keeps the saved one, but only for the same app key", async () => {
  const change = { terminal: "other", appKey: "saved-key", secret: undefined };
  expect(await saveTranzilaSettings(change)).toBe(false);
  expect(await findTranzilaConnection()).toEqual({ ...env, source: "env" });

  await saveTranzilaSettings(saved);
  expect(await saveTranzilaSettings({ ...change, appKey: "new-key" })).toBe(false);
  expect(await findTranzilaConnection()).toEqual({ ...saved, source: "admin" });
  expect(await saveTranzilaSettings(change)).toBe(true);
  expect(await findTranzilaConnection()).toMatchObject({
    terminal: "other",
    secret: "saved-secret",
  });
});

test("the payment form is checked, and never sends the secret back", () => {
  const parse = (fields: Record<string, string>) => {
    const formData = new FormData();
    for (const [name, value] of Object.entries(fields)) formData.set(name, value);
    return parsePaymentForm(formData);
  };
  expect(parse({ terminal: " shop ", appKey: "key", secret: " s3cret " }).input).toEqual({
    terminal: "shop",
    appKey: "key",
    secret: "s3cret",
  });
  expect(parse({ terminal: "shop", appKey: "key", secret: "" }).input).toMatchObject({
    secret: undefined,
  });
  const wrong = parse({ terminal: "", appKey: "מפתח", secret: "two words" });
  expect(wrong.input).toBeUndefined();
  expect(Object.keys(wrong.errors!)).toEqual(["terminal", "appKey", "secret"]);
  expect(JSON.stringify(wrong)).not.toContain("two words");
});

test("a verified charge makes the Order Paid, once, and keeps no card secrets", async () => {
  const order = await addOrder();
  const paymentId = await startPayment(order);
  expect(await startPayment(order)).toBe(paymentId);

  expect(await notify(paymentId)).toBe(true);
  const paid = await stored(order.id);
  expect(paid).toMatchObject({ status: "paid", paidAt: expect.any(Date) });
  expect(await notify(paymentId)).toBe(true);
  expect(await stored(order.id)).toEqual(paid);

  const rows = await db.select().from(payments);
  expect(rows).toHaveLength(1);
  expect(rows[0]).toMatchObject({
    status: "succeeded",
    amount: 5000,
    providerIndex: "7",
    authorizationNumber: "0012345",
    cardLast4: "4242",
  });
  expect(JSON.stringify(rows)).not.toMatch(/secret-token|expiration/);
  expect(await getOrderPayments(paid)).toMatchObject({ paying: { id: paymentId }, extra: [] });
});

test("the Stock goes down once, when the Order becomes Paid", async () => {
  known[9] = transaction(9);
  const order = await addOrder();
  const [product] = await db.insert(products).values({ name: "כובע", slug: "כובע" }).returning();
  const [variant] = await db
    .insert(variants)
    .values({ productId: product!.id, price: 2500, stock: 5 })
    .returning();
  await db.insert(orderLines).values({
    orderId: order.id,
    variantId: variant!.id,
    productName: "כובע",
    unitPrice: 2500,
    quantity: 2,
  });
  const stock = async () => (await db.select().from(variants))[0]!.stock;

  const paymentId = await startPayment(order);
  expect(await stock()).toBe(5);
  await notify(paymentId);
  expect(await stock()).toBe(3);
  await notify(paymentId);
  await notify(paymentId, "9");
  expect(await stock()).toBe(3);
});

test("the payment keeps the name of the field that holds our id", async () => {
  const paymentId = await startPayment(await addOrder());
  known = { 7: transaction(7, { user_defined_2: paymentId.replaceAll("-", "") }) };
  await notify(paymentId);
  const [row] = await db.select().from(payments);
  expect(row!.providerResponse).toMatchObject({ payment_id_fields: "user_defined_2" });
});

test("the API call is signed with the secret, which isn't sent", async () => {
  await notify(await startPayment(await addOrder()));
  const [url, init] = api.mock.calls[0]!;
  expect(url).toBe("https://api.tranzila.com/v1/transactions");
  const headers = init!.headers as Record<string, string>;
  const key = `secret${headers["X-tranzila-api-request-time"]}${headers["X-tranzila-api-nonce"]}`;
  expect(headers["X-tranzila-api-access-token"]).toBe(
    createHmac("sha256", key).update("key").digest("hex"),
  );
  expect(JSON.stringify(init)).not.toContain('"secret');
});

test.each([
  ["is unknown", undefined],
  ["was declined", transaction(7, { processor_response_code: "004" })],
  ["has no result", transaction(7, { processor_response_code: undefined })],
  ["is a refund", transaction(7, { txn_type: "credit" })],
  ["is in dollars", transaction(7, { currency: "2" })],
  ["is older than the Order", transaction(7, { transaction_date: "2020-01-01" })],
  ["has an amount in shekels", transaction(7, { amount: "50.00" })],
  ["has another index", transaction(8)],
  ["was for another payment", transaction(7, { user_defined_3: "0".repeat(32) })],
])("nothing is Paid when the transaction %s", async (_name, found) => {
  known = found ? { 7: found } : {};
  const order = await addOrder();
  expect(await notify(await startPayment(order))).toBe(false);
  const after = await stored(order.id);
  expect(after.status).toBe("pending_payment");
  expect(await getOrderPayments(after)).toMatchObject({ extra: [], unverified: ["7"] });
});

test("nothing is Paid when Tranzila can't be reached, and the next notification settles it", async () => {
  const order = await addOrder();
  const paymentId = await startPayment(order);
  api.mockRejectedValueOnce(new Error("down"));
  expect(await notify(paymentId)).toBe(false);
  expect((await stored(order.id)).status).toBe("pending_payment");
  expect(await notify(paymentId)).toBe(true);
  expect((await stored(order.id)).status).toBe("paid");
});

test("one transaction can't pay for two Orders", async () => {
  const [first, second] = [await addOrder(), await addOrder()];
  const [a, b] = [await startPayment(first), await startPayment(second)];
  const results = await Promise.allSettled([notify(a), notify(b)]);
  expect(results.some(({ status }) => status === "fulfilled")).toBe(true);
  const statuses = [(await stored(first.id)).status, (await stored(second.id)).status];
  expect(statuses.sort()).toEqual(["paid", "pending_payment"]);
});

test("a charge that isn't the Order's total is recorded but doesn't pay", async () => {
  known = { 7: transaction(7, { amount: "100" }) };
  const order = await addOrder();
  expect(await notify(await startPayment(order))).toBe(true);
  const after = await stored(order.id);
  expect(after.status).toBe("pending_payment");
  expect((await getOrderPayments(after)).extra).toMatchObject([{ amount: 100 }]);
});

test("a second charge, and one for an Abandoned Order, are shown to the Merchant", async () => {
  known[9] = transaction(9);
  known[10] = transaction(10);
  const order = await addOrder();
  const paymentId = await startPayment(order);
  await notify(paymentId);
  await notify(paymentId, "9");
  expect(await getOrderPayments(await stored(order.id))).toMatchObject({
    paying: { providerIndex: "7" },
    extra: [{ providerIndex: "9" }],
  });

  const late = await addOrder();
  const latePayment = await startPayment(late);
  await db
    .update(orders)
    .set({ status: "cancelled", cancellationReason: "abandoned", cancelledAt: new Date() })
    .where(eq(orders.id, late.id));
  await notify(latePayment, "10");
  const after = await stored(late.id);
  expect(after.status).toBe("cancelled");
  expect((await getOrderPayments(after)).extra).toHaveLength(1);
});

test("readNotification accepts only a successful charge of a payment", () => {
  const id = "0f8fad5b-d9cb-469f-a165-70867728950e";
  const fields = { Response: "000", index: "12", pdesc: id.replaceAll("-", ""), ccno: "4242" };
  const read = (changes: object = {}) =>
    readNotification(new URLSearchParams({ ...fields, ...changes }));
  expect(read()).toEqual({ paymentId: id, index: "12", cardLast4: "4242" });
  expect(read({ Response: "004" })).toBeUndefined();
  expect(read({ pdesc: "x" })).toBeUndefined();
  expect(read({ index: "12 or 1" })).toBeUndefined();
});

test("the hosted page is opened with a locked amount, or without a lock if there's none", async () => {
  const open = () =>
    openPaymentPage(readTranzilaEnv()!, {
      paymentId: "0f8fad5b-d9cb-469f-a165-70867728950e",
      amount: 4990,
      customer: { name: "דנה", email: "dana@example.com", phone: "0501234567" },
      storeUrl: "https://store.example",
    });
  api.mockResolvedValueOnce(Response.json({ error_code: 0, thtk: "lock" }));
  const { action, fields } = await open();
  expect(action).toBe("https://directng.tranzila.com/test/iframenew.php");
  expect(fields).toMatchObject({ sum: "49.90", currency: "1", thtk: "lock", new_process: "1" });
  api.mockResolvedValueOnce(new Response("", { status: 401 }));
  expect((await open()).fields).not.toHaveProperty("thtk");
});
