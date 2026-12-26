import { and, asc, desc, eq, inArray, ne } from "drizzle-orm";
import { getDb, type Database } from "@/db";
import { images, products, variants } from "@/db/schema";
import { isUuid } from "@/db/uuid";
import type { ImageChange, ImageInput } from "./image-input";
import type { ProductInput } from "./product-input";
import { slugify } from "./slug";

type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

const slugBase = (input: ProductInput) => input.slug ?? (slugify(input.name) || "מוצר");
const numberedSlug = (base: string, attempt: number) =>
  attempt === 1 ? base : `${base}-${attempt}`;

async function addImage(tx: Transaction, image: ImageInput): Promise<string> {
  const [row] = await tx.insert(images).values(image).returning({ id: images.id });
  return row!.id;
}

/**
 * Adds a Product with its one default Variant. Returns undefined if the Merchant chose a slug that
 * another Product has. A slug made from the name gets a number instead: חולצה, חולצה-2.
 */
export async function createProduct(input: ProductInput, image?: ImageInput | null) {
  const base = slugBase(input);
  return getDb().transaction(async (tx) => {
    for (let attempt = 1; ; attempt++) {
      const [product] = await tx
        .insert(products)
        .values({
          name: input.name,
          description: input.description,
          slug: numberedSlug(base, attempt),
        })
        .onConflictDoNothing({ target: products.slug })
        .returning();
      if (product) {
        await tx.insert(variants).values({
          productId: product.id,
          price: input.price,
          compareAtPrice: input.compareAtPrice,
          outOfStock: input.outOfStock,
          imageId: image ? await addImage(tx, image) : null,
        });
        return product;
      }
      if (input.slug) return undefined;
    }
  });
}

/**
 * Changes a Product and its default Variant. An empty slug is made from the name again. Past
 * Orders keep the name and price they were made with.
 */
export async function updateProduct(
  id: string,
  input: ProductInput,
  image?: ImageChange,
): Promise<"updated" | "slug-taken" | "not-found"> {
  if (!isUuid(id)) return "not-found";
  return getDb().transaction(async (tx) => {
    // Locked, so that two saves at once can't leave behind an image that nothing uses.
    const [product] = await tx
      .select({ id: products.id })
      .from(products)
      .where(eq(products.id, id))
      .for("update");
    if (!product) return "not-found";

    const base = slugBase(input);
    let slug = base;
    for (
      let attempt = 2;
      await tx.$count(products, and(eq(products.slug, slug), ne(products.id, id)));
      attempt++
    ) {
      if (input.slug) return "slug-taken";
      slug = numberedSlug(base, attempt);
    }
    await tx
      .update(products)
      .set({ name: input.name, description: input.description, slug })
      .where(eq(products.id, id));

    const defaultVariant = and(eq(variants.productId, id), eq(variants.combinationKey, ""));
    const [previous] = await tx
      .select({ imageId: variants.imageId })
      .from(variants)
      .where(defaultVariant);
    await tx
      .update(variants)
      .set({
        price: input.price,
        compareAtPrice: input.compareAtPrice,
        outOfStock: input.outOfStock,
        imageId: image ? await addImage(tx, image) : image, // Drizzle skips undefined.
      })
      .where(defaultVariant);
    if (image !== undefined && previous?.imageId) {
      await tx.delete(images).where(eq(images.id, previous.imageId));
    }
    return "updated";
  });
}

/** Deletes a Product with its Variants and their images. Past Orders keep their own copy. */
export async function deleteProduct(id: string) {
  if (!isUuid(id)) return;
  await getDb().transaction(async (tx) => {
    const deleted = await tx
      .delete(variants)
      .where(eq(variants.productId, id))
      .returning({ imageId: variants.imageId });
    await tx.delete(products).where(eq(products.id, id));
    const imageIds = deleted.flatMap(({ imageId }) => imageId ?? []);
    if (imageIds.length > 0) await tx.delete(images).where(inArray(images.id, imageIds));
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

export async function findProduct(id: string) {
  if (!isUuid(id)) return undefined;
  return getDb().query.products.findFirst({ with: orderedVariants, where: eq(products.id, id) });
}
