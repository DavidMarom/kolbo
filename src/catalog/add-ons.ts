import { and, asc, eq, inArray, ne } from "drizzle-orm";
import { orderLimit } from "@/cart/lines";
import { getDb, type Transaction } from "@/db";
import { productAddOns, products, variants } from "@/db/schema";
import type { AddOnInput } from "./add-on-input";
import { summarizeVariants } from "./summary";
import { joinOptions, variantOptions } from "./variants";

/** What a discount takes off the price of one unit, in whole agorot. */
export const addOnDiscount = (price: number, discountPercent: number) =>
  Math.round((price * discountPercent) / 100);

/** Replaces the Add-ons of a Product. */
export async function setAddOns(tx: Transaction, productId: string, addOns: AddOnInput[]) {
  await tx.delete(productAddOns).where(eq(productAddOns.productId, productId));
  if (addOns.length === 0) return;
  // Leaves out a Product that was deleted while the form was open.
  const existing = await tx
    .select({ id: products.id })
    .from(products)
    .where(
      and(
        inArray(
          products.id,
          addOns.map((addOn) => addOn.productId),
        ),
        ne(products.id, productId),
      ),
    )
    .for("key share");
  const ids = new Set(existing.map(({ id }) => id));
  const rows = addOns
    .filter((addOn) => ids.has(addOn.productId))
    .map((addOn, position) => ({
      productId,
      addOnProductId: addOn.productId,
      discountPercent: addOn.discountPercent,
      position,
    }));
  if (rows.length > 0) await tx.insert(productAddOns).values(rows);
}

/** The Add-ons that a Customer can buy now with a Product. Leaves out what is Out of Stock. */
export async function listAvailableAddOns(productId: string) {
  const rows = await getDb().query.productAddOns.findMany({
    where: eq(productAddOns.productId, productId),
    orderBy: asc(productAddOns.position),
    with: {
      addOnProduct: {
        with: {
          variants: { orderBy: asc(variants.position), with: { optionValues: true } },
          options: {
            orderBy: (options, { asc }) => asc(options.position),
            with: { values: { orderBy: (values, { asc }) => asc(values.position) } },
          },
        },
      },
    },
  });
  return rows.flatMap(({ discountPercent, addOnProduct: product }) => {
    const available = product.variants.filter(({ outOfStock }) => !outOfStock);
    if (available.length === 0) return [];
    return {
      productId: product.id,
      name: product.name,
      slug: product.slug,
      discountPercent,
      imageId: summarizeVariants(product.variants, product.mainImageId).imageId,
      variants: available.map((variant) => ({
        id: variant.id,
        /** Empty for a default Variant. */
        name: joinOptions(variantOptions(product, variant)),
        price: variant.price,
        discountedPrice: variant.price - addOnDiscount(variant.price, discountPercent),
        maxQuantity: orderLimit(variant.stock),
      })),
    };
  });
}

/** The Add-ons whose Product and Add-on are both among these Products. */
export async function listAddOnsAmong(productIds: string[]) {
  if (productIds.length < 2) return [];
  return getDb()
    .select()
    .from(productAddOns)
    .where(
      and(
        inArray(productAddOns.productId, productIds),
        inArray(productAddOns.addOnProductId, productIds),
      ),
    );
}

/** Every Product that can be an Add-on, by name, for the Product form. */
export function listAddOnChoices(exceptId?: string) {
  return getDb()
    .select({ id: products.id, name: products.name })
    .from(products)
    .where(exceptId === undefined ? undefined : ne(products.id, exceptId))
    .orderBy(asc(products.name), asc(products.id));
}
