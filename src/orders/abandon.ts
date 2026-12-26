import { and, eq, gt, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { orders } from "@/db/schema";

/** An Order still pending payment this long after it was made is Cancelled as Abandoned. */
export const ABANDON_AFTER_SECONDS = 24 * 60 * 60;

const cutoff = sql`now() - make_interval(secs => ${ABANDON_AFTER_SECONDS})`;

/** Still within its time to be paid, even if abandonOverdueOrders() hasn't run yet. */
export const isWithinPaymentTime = () => gt(orders.createdAt, cutoff);

/** When an unpaid Order made at this time is Cancelled. */
export function abandonedAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + ABANDON_AFTER_SECONDS * 1000);
}

/** Cancels every Order whose time to be paid is over, and returns how many there were. */
export async function abandonOverdueOrders(): Promise<number> {
  const abandoned = await getDb()
    .update(orders)
    .set({
      status: "cancelled",
      cancellationReason: "abandoned",
      cancelledAt: sql`now()`,
    })
    .where(and(eq(orders.status, "pending_payment"), lte(orders.createdAt, cutoff)))
    .returning({ id: orders.id });
  return abandoned.length;
}
