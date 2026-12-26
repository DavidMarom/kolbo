import { and, asc, eq, inArray, max, ne } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import { categories, productCategories, products } from "@/db/schema";
import { isUuid } from "@/db/uuid";
import type { CategoryInput } from "./category-input";
import { trySlugs } from "./slug";

const FALLBACK_SLUG = "קטגוריה";
const inOrder = [asc(categories.position), asc(categories.createdAt)];

async function setProducts(tx: Transaction, categoryId: string, productIds: string[]) {
  await tx.delete(productCategories).where(eq(productCategories.categoryId, categoryId));
  const ids = productIds.filter(isUuid);
  if (ids.length === 0) return;
  // Leaves out a Product that was deleted while the form was open.
  const existing = await tx
    .select({ productId: products.id })
    .from(products)
    .where(inArray(products.id, ids))
    .for("share");
  if (existing.length === 0) return;
  await tx
    .insert(productCategories)
    .values(existing.map(({ productId }) => ({ productId, categoryId })));
}

/**
 * Adds a Category after the others. Returns undefined if the Merchant chose a slug that another
 * Category has.
 */
export async function createCategory(input: CategoryInput) {
  return getDb().transaction(async (tx) => {
    const [last] = await tx.select({ position: max(categories.position) }).from(categories);
    const position = (last?.position ?? -1) + 1;
    const category = await trySlugs(input, FALLBACK_SLUG, async (slug) => {
      const [row] = await tx
        .insert(categories)
        .values({ name: input.name, slug, position })
        .onConflictDoNothing({ target: categories.slug })
        .returning();
      return row;
    });
    if (category) await setProducts(tx, category.id, input.productIds);
    return category;
  });
}

/** Changes a Category and which Products are in it. An empty slug is made from the name again. */
export async function updateCategory(
  id: string,
  input: CategoryInput,
): Promise<"updated" | "slug-taken" | "not-found"> {
  if (!isUuid(id)) return "not-found";
  return getDb().transaction(async (tx) => {
    const [category] = await tx
      .select({ id: categories.id })
      .from(categories)
      .where(eq(categories.id, id))
      .for("update");
    if (!category) return "not-found";
    const slug = await trySlugs(input, FALLBACK_SLUG, async (slug) =>
      (await tx.$count(categories, and(eq(categories.slug, slug), ne(categories.id, id))))
        ? undefined
        : slug,
    );
    if (!slug) return "slug-taken";
    await tx.update(categories).set({ name: input.name, slug }).where(eq(categories.id, id));
    await setProducts(tx, id, input.productIds);
    return "updated";
  });
}

/** Moves a Category one place up or down. */
export async function moveCategory(id: string, direction: "up" | "down") {
  await getDb().transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(categories)
      .orderBy(...inOrder)
      .for("update");
    const from = rows.findIndex((row) => row.id === id);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from === -1 || !rows[to]) return;
    [rows[from], rows[to]] = [rows[to], rows[from]!];
    for (const [position, row] of rows.entries()) {
      if (row.position === position) continue;
      await tx.update(categories).set({ position }).where(eq(categories.id, row.id));
    }
  });
}

/** Deletes a Category. Its Products stay in the Store. */
export async function deleteCategory(id: string) {
  if (!isUuid(id)) return;
  await getDb().delete(categories).where(eq(categories.id, id));
}

export function listCategories() {
  return getDb().query.categories.findMany({
    with: { productCategories: true },
    orderBy: inOrder,
  });
}

export async function findCategory(id: string) {
  if (!isUuid(id)) return undefined;
  return getDb().query.categories.findFirst({
    with: { productCategories: true },
    where: eq(categories.id, id),
  });
}

export function findCategoryBySlug(slug: string) {
  return getDb().query.categories.findFirst({ where: eq(categories.slug, slug) });
}
