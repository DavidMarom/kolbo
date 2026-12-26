import { and, asc, eq, inArray, isNotNull, lt, sql } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import { orderLines, products, variants } from "@/db/schema";

/**
 * Lowers the stock of what is in an Order. Call it once, in the transaction that marks the Order
 * Paid. The Customer was already charged by then, so a shortage never stops it: the stock goes down
 * to 0, and the Order Line keeps how many are missing. Variants with no limit are left alone.
 */
export async function takeStock(tx: Transaction, orderId: string): Promise<void> {
  // The same lock as lockProduct(), so the Merchant can't be saving these Products meanwhile.
  // Always in the same order, so that two Orders at once don't wait for each other.
  await tx
    .select({ id: products.id })
    .from(products)
    .where(
      inArray(
        products.id,
        tx
          .select({ id: variants.productId })
          .from(orderLines)
          .innerJoin(variants, eq(variants.id, orderLines.variantId))
          .where(eq(orderLines.orderId, orderId)),
      ),
    )
    .orderBy(asc(products.id))
    .for("update");

  const lines = await tx
    .select({
      id: orderLines.id,
      variantId: variants.id,
      quantity: orderLines.quantity,
      stock: variants.stock,
    })
    .from(orderLines)
    .innerJoin(variants, eq(variants.id, orderLines.variantId))
    .where(and(eq(orderLines.orderId, orderId), isNotNull(variants.stock)));
  for (const { id, variantId, quantity, stock } of lines) {
    const missingQuantity = Math.max(quantity - stock!, 0);
    await tx
      .update(variants)
      .set({ stock: sql`greatest(${variants.stock} - ${quantity}::integer, 0)` })
      .where(eq(variants.id, variantId));
    if (missingQuantity > 0) {
      await tx.update(orderLines).set({ missingQuantity }).where(eq(orderLines.id, id));
    }
  }
}

/**
 * The lines of an Order that ask for more than there is now. Check it right before sending the
 * Customer to pay, because the stock may have changed since the Order was made.
 */
export function findShortages(orderId: string) {
  return getDb()
    .select({ id: orderLines.id, quantity: orderLines.quantity, stock: variants.stock })
    .from(orderLines)
    .innerJoin(variants, eq(variants.id, orderLines.variantId))
    .where(and(eq(orderLines.orderId, orderId), lt(variants.stock, orderLines.quantity)));
}
