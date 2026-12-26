import { eq } from "drizzle-orm";
import type { Transaction } from "@/db";
import { products } from "@/db/schema";
import { isUuid } from "@/db/uuid";

/**
 * Locks a Product until the transaction ends, so that two saves at once can't mix up its Variants
 * or leave behind an image that nothing uses. Returns false if there is no such Product.
 */
export async function lockProduct(tx: Transaction, id: string): Promise<boolean> {
  if (!isUuid(id)) return false;
  const rows = await tx
    .select({ id: products.id })
    .from(products)
    .where(eq(products.id, id))
    .for("update");
  return rows.length > 0;
}
