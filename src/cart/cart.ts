import { asc, inArray } from "drizzle-orm";
import { listAddOnsAmong } from "@/catalog/add-ons";
import { summarizeVariants } from "@/catalog/summary";
import { joinOptions, variantOptions } from "@/catalog/variants";
import { getDb } from "@/db";
import { productOptions, productOptionValues, variants } from "@/db/schema";
import { addOnDiscounts, type LineDiscount } from "./add-on-discounts";
import { orderLimit, type CartLine } from "./lines";

const NO_DISCOUNT: LineDiscount = { discount: 0, discountedQuantity: 0 };

/**
 * Looks up the Variants of a Cart as they are in the catalog now. A line whose Variant was deleted
 * is left out. An Out of Stock line stays, but isn't part of the total. A line with more than there
 * is in stock is lowered to what there is. An Add-on that is there with its Product gets its discount,
 * however it was added.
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
  const plainLines = cartLines.flatMap(({ variantId, quantity: wanted }) => {
    const variant = byId.get(variantId);
    if (!variant) return [];
    const { product, price, stock, outOfStock } = variant;
    const maxQuantity = orderLimit(stock);
    const quantity = Math.min(wanted, maxQuantity);
    const options = variantOptions(product, variant);
    return {
      variantId,
      productId: product.id,
      quantity,
      /** The most of this Variant that can be ordered now. */
      maxQuantity,
      /** Whether the Customer wanted more than there is. */
      isLowered: quantity < wanted,
      productName: product.name,
      productSlug: product.slug,
      options,
      /** Empty for a default Variant. */
      variantName: joinOptions(options),
      // As on the Product's page: better the Product in another color than no picture at all.
      imageId: variant.imageId ?? summarizeVariants(product.variants, product.mainImageId).imageId,
      price,
      outOfStock,
    };
  });
  const discounts = addOnDiscounts(
    plainLines.filter(({ outOfStock }) => !outOfStock),
    await listAddOnsAmong([...new Set(plainLines.map(({ productId }) => productId))]),
  );
  const lines = plainLines.map((line) => {
    const { discount, discountedQuantity } = discounts.get(line.variantId) ?? NO_DISCOUNT;
    const lineTotal = line.price * line.quantity - discount;
    return { ...line, discount, discountedQuantity, lineTotal };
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
