import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import {
  categories,
  productCategories,
  productOptions,
  productOptionValues,
  products,
  variants,
} from "@/db/schema";
import { isUuid } from "@/db/uuid";
import type { ImageChange, ImageInput } from "./image-input";
import { addImage, deleteUnusedImages } from "./images";
import type { ProductInput } from "./product-input";
import { trySlugs } from "./slug";
import type { VariantInput } from "./variant-input";

const FALLBACK_SLUG = "מוצר";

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

async function setCategories(tx: Transaction, productId: string, categoryIds: string[]) {
  await tx.delete(productCategories).where(eq(productCategories.productId, productId));
  const ids = categoryIds.filter(isUuid);
  if (ids.length === 0) return;
  // Leaves out a Category that was deleted while the form was open.
  const existing = await tx
    .select({ categoryId: categories.id })
    .from(categories)
    .where(inArray(categories.id, ids))
    .for("share");
  if (existing.length === 0) return;
  await tx
    .insert(productCategories)
    .values(existing.map(({ categoryId }) => ({ productId, categoryId })));
}

/**
 * Adds a Product with its one default Variant. Returns undefined if the Merchant chose a slug that
 * another Product has.
 */
export async function createProduct(
  input: ProductInput & { variant: VariantInput },
  image?: ImageInput | null,
) {
  return getDb().transaction(async (tx) => {
    const product = await trySlugs(input, FALLBACK_SLUG, async (slug) => {
      const [row] = await tx
        .insert(products)
        .values({ name: input.name, description: input.description, slug })
        .onConflictDoNothing({ target: products.slug })
        .returning();
      return row;
    });
    if (!product) return undefined;
    await tx.insert(variants).values({
      productId: product.id,
      ...input.variant,
      imageId: image ? await addImage(tx, image) : null,
    });
    await setCategories(tx, product.id, input.categoryIds);
    return product;
  });
}

/**
 * Changes a Product and its default Variant. An empty slug is made from the name again. Past
 * Orders keep the name and price they were made with. The Variants of a Product with options are
 * changed by updateVariants() and setVariantImage() instead.
 */
export async function updateProduct(
  id: string,
  input: ProductInput,
  image?: ImageChange,
): Promise<"updated" | "slug-taken" | "not-found"> {
  return getDb().transaction(async (tx) => {
    if (!(await lockProduct(tx, id))) return "not-found";

    const slug = await trySlugs(input, FALLBACK_SLUG, async (slug) =>
      (await tx.$count(products, and(eq(products.slug, slug), ne(products.id, id))))
        ? undefined
        : slug,
    );
    if (!slug) return "slug-taken";
    await tx
      .update(products)
      .set({ name: input.name, description: input.description, slug })
      .where(eq(products.id, id));
    await setCategories(tx, id, input.categoryIds);

    // There is no default Variant if options were added while the form was open.
    const [variant] = await tx
      .select({ id: variants.id, imageId: variants.imageId })
      .from(variants)
      .where(and(eq(variants.productId, id), eq(variants.combinationKey, "")));
    if (input.variant && variant) {
      await tx
        .update(variants)
        .set({
          ...input.variant,
          imageId: image ? await addImage(tx, image) : image, // Drizzle skips undefined.
        })
        .where(eq(variants.id, variant.id));
      await deleteUnusedImages(tx, [variant.imageId]);
    }
    return "updated";
  });
}

/** Deletes a Product with its Variants and their images. Past Orders keep their own copy. */
export async function deleteProduct(id: string) {
  await getDb().transaction(async (tx) => {
    if (!(await lockProduct(tx, id))) return;
    const deleted = await tx
      .delete(variants)
      .where(eq(variants.productId, id))
      .returning({ imageId: variants.imageId });
    await tx.delete(products).where(eq(products.id, id));
    await deleteUnusedImages(
      tx,
      deleted.map(({ imageId }) => imageId),
    );
  });
}

const orderedVariants = { orderBy: asc(variants.position) } as const;

/** Every Product, or those in one Category, with its Variants. Newest first. */
export function listProducts(categoryId?: string) {
  const db = getDb();
  return db.query.products.findMany({
    with: { variants: orderedVariants, productCategories: { with: { category: true } } },
    where:
      categoryId === undefined
        ? undefined
        : inArray(
            products.id,
            db
              .select({ id: productCategories.productId })
              .from(productCategories)
              .where(eq(productCategories.categoryId, categoryId)),
          ),
    orderBy: [desc(products.createdAt)],
  });
}

const details = {
  variants: { ...orderedVariants, with: { optionValues: true } },
  options: {
    orderBy: asc(productOptions.position),
    with: { values: { orderBy: asc(productOptionValues.position) } },
  },
  productCategories: { with: { category: true } },
} as const;

export function findProductBySlug(slug: string) {
  return getDb().query.products.findFirst({ with: details, where: eq(products.slug, slug) });
}

export async function findProduct(id: string) {
  if (!isUuid(id)) return undefined;
  return getDb().query.products.findFirst({ with: details, where: eq(products.id, id) });
}

export type ProductDetails = NonNullable<Awaited<ReturnType<typeof findProduct>>>;
