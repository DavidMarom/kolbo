import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { getDb } from "@/db";
import { orderLines, orders, payments, products, taxDocuments, variants } from "@/db/schema";
import { expectViolation, resetDb } from "./db";

const db = getDb();

beforeEach(resetDb);

const checkout = {
  customerName: "ישראל ישראלי",
  customerPhone: "0501234567",
  customerEmail: "customer@example.com",
  deliveryCity: "חיפה",
  deliveryStreet: "הרצל 1",
  shippingMethodName: "משלוח עד הבית",
  isSelfPickup: false,
  linesTotal: 9980,
  shippingPrice: 3000,
  total: 12980,
};

async function addOrder(values: Partial<typeof orders.$inferInsert> = {}) {
  const [order] = await db
    .insert(orders)
    .values({ ...checkout, ...values })
    .returning();
  return order!;
}

const now = new Date();

test("Order Numbers start at 1001 and go up by one", async () => {
  const first = await addOrder();
  const second = await addOrder();
  expect(first).toMatchObject({ orderNumber: 1001, status: "pending_payment" });
  expect(second.orderNumber).toBe(1002);
});

test("the status and its timestamps agree", async () => {
  await addOrder({ status: "paid", paidAt: now });
  await addOrder({ status: "fulfilled", paidAt: now, fulfilledAt: now });
  await addOrder({
    status: "cancelled",
    paidAt: now,
    cancelledAt: now,
    cancellationReason: "merchant",
  });
  await expectViolation(addOrder({ status: "paid" }), "orders_status_matches_timestamps");
  await expectViolation(addOrder({ paidAt: now }), "orders_status_matches_timestamps");
  await expectViolation(
    addOrder({ status: "fulfilled", fulfilledAt: now }),
    "orders_status_matches_timestamps",
  );
});

test("a Cancelled Order has a reason, and an Abandoned one was never Paid", async () => {
  const abandoned = {
    status: "cancelled",
    cancelledAt: now,
    cancellationReason: "abandoned",
  } as const;
  await addOrder(abandoned);
  await expectViolation(
    addOrder({ ...abandoned, cancellationReason: null }),
    "orders_cancellation_reason_only_when_cancelled",
  );
  await expectViolation(addOrder({ ...abandoned, paidAt: now }), "orders_abandoned_never_paid");
});

test("a delivery address is required unless the Order is for self-pickup", async () => {
  const noAddress = { deliveryCity: null, deliveryStreet: null };
  await addOrder({ ...noAddress, isSelfPickup: true });
  await expectViolation(addOrder(noAddress), "orders_customer_details_present_or_anonymized");
});

test("Anonymize removes every personal detail and keeps the amounts", async () => {
  const order = await addOrder({ note: "להשאיר ליד הדלת" });
  const anonymize = (values: Partial<typeof orders.$inferInsert>) =>
    db
      .update(orders)
      .set({
        customerName: null,
        customerPhone: null,
        customerEmail: null,
        deliveryCity: null,
        deliveryStreet: null,
        anonymizedAt: now,
        ...values,
      })
      .where(eq(orders.id, order.id))
      .returning();

  await expectViolation(anonymize({}), "orders_customer_details_present_or_anonymized");
  const [anonymized] = await anonymize({ note: null });
  expect(anonymized).toMatchObject({ customerName: null, total: 12980 });
});

test("the total is the lines plus shipping", async () => {
  await expectViolation(addOrder({ total: 1 }), "orders_totals_add_up");
});

test("an Order line outlives the Product it came from", async () => {
  const order = await addOrder();
  const [product] = await db.insert(products).values({ name: "חולצה", slug: "חולצה" }).returning();
  const [variant] = await db
    .insert(variants)
    .values({ productId: product!.id, price: 4990 })
    .returning();
  const options = [{ name: "מידה", value: "M" }];
  await db.insert(orderLines).values({
    orderId: order.id,
    variantId: variant!.id,
    productName: "חולצה",
    options,
    unitPrice: 4990,
    quantity: 2,
  });

  await db.delete(variants).where(eq(variants.id, variant!.id));
  await db.delete(products).where(eq(products.id, product!.id));

  const [line] = await db.select().from(orderLines).where(eq(orderLines.orderId, order.id));
  expect(line).toMatchObject({ variantId: null, productName: "חולצה", options, unitPrice: 4990 });
  await expectViolation(
    db.delete(orders).where(eq(orders.id, order.id)),
    "order_lines_order_id_orders_id_fk",
  );
});

test("a repeated payment notification can't add a second charge", async () => {
  const order = await addOrder();
  const charge = {
    orderId: order.id,
    kind: "charge",
    amount: 12980,
    providerTerminal: "terminal",
    providerTransactionId: "1",
  } as const;
  await db.insert(payments).values({ ...charge, status: "succeeded" });
  await expectViolation(
    db.insert(payments).values(charge),
    "payments_provider_transaction_id_unique",
  );
  await expectViolation(
    db.insert(payments).values({ ...charge, providerTerminal: null }),
    "payments_transaction_has_terminal",
  );
});

test("a charge is reversed once, by a refund or a void, and a failed attempt can be repeated", async () => {
  const order = await addOrder();
  const [charge] = await db
    .insert(payments)
    .values({ orderId: order.id, kind: "charge", status: "succeeded", amount: 12980 })
    .returning();
  const refund = {
    orderId: order.id,
    kind: "refund",
    amount: 12980,
    reversedPaymentId: charge!.id,
  } as const;
  await db.insert(payments).values({ ...refund, status: "failed" });
  await db.insert(payments).values(refund);
  await expectViolation(
    db.insert(payments).values({ ...refund, kind: "void" }),
    "payments_one_reversal_per_charge",
  );
  await expectViolation(
    db.insert(payments).values({ ...refund, reversedPaymentId: null }),
    "payments_reversal_has_charge",
  );
});

test("an Order has one Tax Document, cancelled by one document of each kind", async () => {
  const order = await addOrder();
  const invoice = { orderId: order.id, kind: "tax_invoice_receipt" } as const;
  const [document] = await db.insert(taxDocuments).values(invoice).returning();
  expect(document).toMatchObject({ status: "pending", failedAttempts: 0 });
  await expectViolation(db.insert(taxDocuments).values(invoice), "tax_documents_one_per_order");

  const credit = {
    orderId: order.id,
    kind: "credit_invoice",
    cancelsDocumentId: document!.id,
  } as const;
  await db.insert(taxDocuments).values([credit, { ...credit, kind: "negative_receipt" }]);
  await expectViolation(
    db.insert(taxDocuments).values(credit),
    "tax_documents_one_cancellation_per_kind",
  );
  await expectViolation(
    db.update(taxDocuments).set({ status: "issued" }).where(eq(taxDocuments.id, document!.id)),
    "tax_documents_issued_has_details",
  );
});
