import { and, desc, eq } from "drizzle-orm";
import { takeStock } from "@/catalog/stock";
import { isOrderCouponUsable } from "@/coupons/coupons";
import { getDb } from "@/db";
import { coupons, orders, payments } from "@/db/schema";
import { isWithinPaymentTime } from "@/orders/abandon";
import { findTranzilaConnection } from "./settings";
import { type Charge, type Notification, verifyCharge } from "./tranzila";

/** The payment to open the hosted page for. Coming back to the page continues the same one. */
export async function startPayment(order: { id: string; total: number }): Promise<string> {
  const db = getDb();
  const [open] = await db
    .select({ id: payments.id })
    .from(payments)
    .where(
      and(
        eq(payments.orderId, order.id),
        eq(payments.kind, "charge"),
        eq(payments.status, "pending"),
        eq(payments.amount, order.total),
      ),
    )
    .limit(1);
  if (open) return open.id;
  const [created] = await db
    .insert(payments)
    .values({ orderId: order.id, kind: "charge", amount: order.total })
    .returning({ id: payments.id });
  return created!.id;
}

/**
 * Handles a notification about a successful charge: checks it with Tranzila, records it, and marks
 * the Order Paid. Returns whether it is settled. If not, Tranzila should send it again.
 */
export async function receiveNotification(notification: Notification): Promise<boolean> {
  const config = await findTranzilaConnection();
  if (!config) {
    console.error("A Tranzila notification arrived, but Tranzila isn't connected.");
    return false;
  }
  const [payment] = await getDb()
    .select()
    .from(payments)
    .where(and(eq(payments.id, notification.paymentId), eq(payments.kind, "charge")));
  if (!payment) return true; // Not from this Store's payment page.
  if (await isRecorded(config.terminal, notification.index)) return true;

  let charge: Charge;
  try {
    charge = await verifyCharge(config, notification, payment.createdAt);
  } catch (error) {
    console.error(`Tranzila payment ${payment.id} couldn't be verified:`, error);
    // The Merchant sees this next to the Order, because the Customer may have been charged.
    await getDb()
      .update(payments)
      .set({ providerResponse: { unverifiedIndex: notification.index } })
      .where(and(eq(payments.id, payment.id), eq(payments.status, "pending")));
    return false;
  }
  await recordCharge(payment.orderId, config.terminal, notification, charge);
  return true;
}

async function isRecorded(terminal: string, index: string): Promise<boolean> {
  const [recorded] = await getDb()
    .select({ id: payments.id })
    .from(payments)
    .where(
      and(
        eq(payments.providerTerminal, terminal),
        eq(payments.kind, "charge"),
        eq(payments.providerTransactionId, index),
      ),
    );
  return !!recorded;
}

/**
 * Records a verified charge, and marks its Order Paid if it was waiting for exactly this amount.
 * Besides completeFreeOrder(), this is the only place where an Order becomes Paid. A charge that can't pay for its Order, such as
 * a second one or one for an Abandoned Order, is still recorded, so that the Merchant can refund it.
 */
async function recordCharge(
  orderId: string,
  terminal: string,
  { paymentId, index, cardLast4 }: Notification,
  charge: Charge,
) {
  await getDb().transaction(async (tx) => {
    // The lock makes notifications about the same Order wait for each other.
    const [order] = await tx.select().from(orders).where(eq(orders.id, orderId)).for("update");
    const now = new Date();
    const values = {
      status: "succeeded",
      amount: charge.amount,
      installments: charge.installments,
      cardLast4,
      providerTerminal: terminal,
      providerTransactionId: index,
      providerIndex: index,
      authorizationNumber: charge.authorizationNumber,
      providerResponse: charge.details,
      completedAt: now,
    } as const;
    const [updated] = await tx
      .update(payments)
      .set(values)
      .where(and(eq(payments.id, paymentId), eq(payments.status, "pending")))
      .returning({ id: payments.id });
    // The unique index refuses a transaction that was already recorded, and undoes all of this.
    if (!updated) await tx.insert(payments).values({ ...values, orderId, kind: "charge" });

    if (order!.status === "pending_payment" && order!.total === charge.amount) {
      await tx.update(orders).set({ status: "paid", paidAt: now }).where(eq(orders.id, orderId));
      await takeStock(tx, orderId);
    } else {
      console.error(`Tranzila transaction ${index} was charged but doesn't pay for its Order.`);
    }
  });
}

/**
 * Marks an Order Paid without a charge, when its Coupon covers all of it. Returns false, and changes
 * nothing, if there is something to pay or the Coupon can't be used any more.
 */
export async function completeFreeOrder(orderId: string): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    const [order] = await tx
      .select()
      .from(orders)
      .where(
        and(eq(orders.id, orderId), eq(orders.status, "pending_payment"), isWithinPaymentTime()),
      )
      .for("update");
    if (!order || order.total !== 0 || order.couponId === null) return false;
    // Nobody was charged, so here the limit on uses can be kept exactly.
    await tx.select().from(coupons).where(eq(coupons.id, order.couponId)).for("update");
    if (!(await isOrderCouponUsable(order, tx))) return false;
    await tx
      .update(orders)
      .set({ status: "paid", paidAt: new Date() })
      .where(eq(orders.id, orderId));
    await takeStock(tx, orderId);
    return true;
  });
}

/** What the Merchant should know about the payments of an Order. */
export async function getOrderPayments(order: { id: string; status: string; total: number }) {
  const charges = await getDb()
    .select()
    .from(payments)
    .where(and(eq(payments.orderId, order.id), eq(payments.kind, "charge")))
    .orderBy(desc(payments.createdAt));
  const succeeded = charges.filter(({ status }) => status === "succeeded");
  const isPaid = order.status === "paid" || order.status === "fulfilled";
  const paying = isPaid ? succeeded.findLast(({ amount }) => amount === order.total) : undefined;
  return {
    /** The charge that paid for the Order. */
    paying,
    /** Money that was taken and doesn't pay for the Order. */
    extra: succeeded.filter((charge) => charge !== paying),
    /** Tranzila's index of charges that were reported and couldn't be verified. */
    unverified: charges.flatMap(({ status, providerResponse }) => {
      const index = (providerResponse as { unverifiedIndex?: string } | null)?.unverifiedIndex;
      return status === "pending" && index ? [index] : [];
    }),
  };
}
