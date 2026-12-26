import { asc, inArray } from "drizzle-orm";
import { summarizeVariants } from "@/catalog/summary";
import { joinOptions, variantOptions } from "@/catalog/variants";
import { getDb } from "@/db";
import { productOptions, productOptionValues, variants } from "@/db/schema";
import type { CartLine } from "./lines";

/**
 * Looks up the Variants of a Cart as they are in the catalog now. A line whose Variant was deleted
 * is left out. An Out of Stock line stays, but isn't part of the total.
 */
export async function loadCart(cartLines: CartLine[]) {
  const found =
    cartLines.length === 0
      ? []
      : await getDb().query.variants.findMany({
          where: inArray(
            variants.id,
            cartLines.map(({ variantId }) => variantId),
          ),
          with: {
            optionValues: true,
            product: {
              with: {
                variants: { orderBy: asc(variants.position) },
                options: {
                  orderBy: asc(productOptions.position),
                  with: { values: { orderBy: asc(productOptionValues.position) } },
                },
              },
            },
          },
        });
  const byId = new Map(found.map((variant) => [variant.id, variant]));
  const lines = cartLines.flatMap(({ variantId, quantity }) => {
    const variant = byId.get(variantId);
    if (!variant) return [];
    const { product, price, outOfStock } = variant;
    const options = variantOptions(product, variant);
    return {
      variantId,
      quantity,
      productName: product.name,
      productSlug: product.slug,
      options,
      /** Empty for a default Variant. */
      variantName: joinOptions(options),
      // As on the Product's page: better the Product in another color than no picture at all.
      imageId: variant.imageId ?? summarizeVariants(product.variants).imageId,
      price,
      outOfStock,
      lineTotal: price * quantity,
    };
  });
  return {
    lines,
    total: lines.reduce((sum, line) => (line.outOfStock ? sum : sum + line.lineTotal), 0),
    itemCount: lines.reduce((sum, { quantity }) => sum + quantity, 0),
    /** Whether a Variant in the Cart was deleted from the catalog. */
    hasDeleted: lines.length < cartLines.length,
  };
}

export type Cart = Awaited<ReturnType<typeof loadCart>>;
