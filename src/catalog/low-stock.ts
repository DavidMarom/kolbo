import { asc, lte, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { productOptions, variants } from "@/db/schema";
import { variantName } from "./variants";

/** A Variant with this many left, or fewer, has Low Stock. */
export const LOW_STOCK = 3;

/**
 * The Variants that are running out, fewest left first, then the ones already Out of Stock.
 * With it, how many there are of each. A Variant with no limit is never here.
 */
export async function listLowStock(limit: number) {
  const isLow = lte(variants.stock, LOW_STOCK);
  const [rows, [counts]] = await Promise.all([
    getDb().query.variants.findMany({
      where: isLow,
      orderBy: [
        asc(variants.outOfStock),
        asc(variants.stock),
        asc(variants.productId),
        asc(variants.position),
      ],
      limit,
      with: {
        optionValues: true,
        product: {
          with: { options: { orderBy: asc(productOptions.position), with: { values: true } } },
        },
      },
    }),
    getDb()
      .select({
        low: sql<number>`count(*) filter (where not ${variants.outOfStock})`.mapWith(Number),
        outOfStock: sql<number>`count(*) filter (where ${variants.outOfStock})`.mapWith(Number),
      })
      .from(variants)
      .where(isLow),
  ]);
  return {
    variants: rows.map((variant) => ({
      id: variant.id,
      productId: variant.productId,
      productName: variant.product.name,
      /** Empty for a default Variant. */
      name: variantName(variant.product, variant),
      stock: variant.stock!,
    })),
    ...counts!,
  };
}
