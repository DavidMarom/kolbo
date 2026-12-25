import { asc, desc, eq } from "drizzle-orm";
import { getDb } from "@/db";
import { products, variants } from "@/db/schema";
import type { ProductInput } from "./product-input";
import { slugify } from "./slug";

/**
 * Adds a Product with its one default Variant. Returns undefined if the Merchant chose a slug that
 * another Product has. A slug made from the name gets a number instead: חולצה, חולצה-2.
 */
export async function createProduct(input: ProductInput) {
  const base = input.slug ?? (slugify(input.name) || "מוצר");
  return getDb().transaction(async (tx) => {
    for (let attempt = 1; ; attempt++) {
      const [product] = await tx
        .insert(products)
        .values({
          name: input.name,
          description: input.description,
          slug: attempt === 1 ? base : `${base}-${attempt}`,
        })
        .onConflictDoNothing({ target: products.slug })
        .returning();
      if (product) {
        await tx.insert(variants).values({
          productId: product.id,
          price: input.price,
          compareAtPrice: input.compareAtPrice,
          outOfStock: input.outOfStock,
        });
        return product;
      }
      if (input.slug) return undefined;
    }
  });
}

const orderedVariants = { variants: { orderBy: asc(variants.position) } } as const;

/** Every Product with its Variants, newest first. */
export function listProducts() {
  return getDb().query.products.findMany({
    with: orderedVariants,
    orderBy: [desc(products.createdAt)],
  });
}

export function findProductBySlug(slug: string) {
  return getDb().query.products.findFirst({
    with: orderedVariants,
    where: eq(products.slug, slug),
  });
}
