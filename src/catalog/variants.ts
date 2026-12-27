import { and, asc, eq, inArray, sql } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import {
  productOptions,
  productOptionValues,
  products,
  variantCombinationKey,
  variantOptionValues,
  variants,
} from "@/db/schema";
import type { ImageChange } from "./image-input";
import { addImage, deleteUnusedImages } from "./images";
import { lockProduct } from "./lock";
import { combine, type OptionInput } from "./option-input";
import type { ProductDetails } from "./products";
import type { VariantInput } from "./variant-input";

/** An option after saving. `kept` is false if it was just added. */
type SavedOption = { id: string; kept: boolean; valueIds: string[] };

/** Replaces the options of a Product. Returns false if there is no such Product. */
export async function saveOptions(productId: string, options: OptionInput[]): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    if (!(await lockProduct(tx, productId))) return false;
    await replaceVariants(tx, productId, options);
    return true;
  });
}

/**
 * Replaces the options of a Product, and makes its Variants match: exactly one for each
 * combination of values. The Product must be locked, or new.
 *
 * A Variant whose combination stays keeps its id, price, stock and image, also when a value is
 * renamed. A new Variant starts with the price of the most similar one. When an option is added,
 * each Variant becomes the one with the option's first value, and is copied to the others.
 *
 * `stocks` has the stock of each combination, in order. Where it has none, stock is never made up:
 * a Variant that is new next to ones with a limit starts at 0, and Variants that become one are
 * added up.
 */
export async function replaceVariants(
  tx: Transaction,
  productId: string,
  options: OptionInput[],
  stocks: (number | null | undefined)[] = [],
): Promise<void> {
  const before = (
    await tx.query.variants.findMany({
      where: eq(variants.productId, productId),
      orderBy: asc(variants.position),
      with: { optionValues: true },
    })
  ).map(({ optionValues, ...variant }) => ({
    ...variant,
    valueByOption: new Map(optionValues.map((v) => [v.optionId, v.optionValueId])),
  }));
  // Frees the options and values to be deleted. The links are made again below.
  await tx.delete(variantOptionValues).where(eq(variantOptionValues.productId, productId));
  const saved = await replaceOptions(tx, productId, options);
  const keptOptions = saved.filter(({ kept }) => kept);

  const reused = new Set<string>();
  const after = combinations(saved).map((valueByOption, position) => {
    const similarity = before.map(
      (variant) =>
        keptOptions.filter(({ id }) => variant.valueByOption.get(id) === valueByOption.get(id))
          .length,
    );
    const best = Math.max(...similarity);
    const similar = before.filter((_, index) => similarity[index] === best);
    const source = similar[0]!;
    const sameCombination = best === keptOptions.length;
    const sameImage = similar.every(({ imageId }) => imageId === source.imageId);
    const id = sameCombination && !reused.has(source.id) ? source.id : undefined;
    if (id) reused.add(id);
    return {
      id,
      valueByOption,
      row: {
        productId,
        combinationKey: variantCombinationKey([...valueByOption.values()]),
        position,
        price: source.price,
        compareAtPrice: source.compareAtPrice,
        stock:
          stocks[position] !== undefined
            ? stocks[position]
            : id
              ? addUpStock(similar)
              : similar.every(({ stock }) => stock === null)
                ? null
                : 0,
        // The image of a blue shirt is right for a new size in blue, but not for a red shirt.
        imageId: sameCombination || sameImage ? source.imageId : null,
      },
    };
  });

  const removed = before.filter(({ id }) => !reused.has(id));
  if (removed.length > 0) {
    await tx.delete(variants).where(
      inArray(
        variants.id,
        removed.map(({ id }) => id),
      ),
    );
  }
  for (const { id, valueByOption, row } of after) {
    const [variant] = id
      ? await tx.update(variants).set(row).where(eq(variants.id, id)).returning()
      : await tx.insert(variants).values(row).returning();
    if (valueByOption.size === 0) continue;
    await tx.insert(variantOptionValues).values(
      [...valueByOption].map(([optionId, optionValueId]) => ({
        variantId: variant!.id,
        productId,
        optionId,
        optionValueId,
      })),
    );
  }
  await deleteUnusedImages(
    tx,
    before.map(({ imageId }) => imageId),
  );
}

/** The stock of Variants together. No limit on one of them is no limit on all. */
function addUpStock(variants: { stock: number | null }[]): number | null {
  return variants.reduce<number | null>(
    (sum, { stock }) => (sum === null || stock === null ? null : sum + stock),
    0,
  );
}

async function replaceOptions(
  tx: Transaction,
  productId: string,
  options: OptionInput[],
): Promise<SavedOption[]> {
  const previous = await tx.query.productOptions.findMany({
    where: eq(productOptions.productId, productId),
    with: { values: true },
  });
  const keptIds = new Set(options.map(({ id }) => id));
  const keptValueIds = new Set(options.flatMap(({ values }) => values.map(({ id }) => id)));
  for (const option of previous) {
    if (!keptIds.has(option.id)) {
      await tx.delete(productOptions).where(eq(productOptions.id, option.id));
      continue;
    }
    // Names are unique at every moment, so make them free first. Otherwise two can't be swapped.
    await tx
      .update(productOptions)
      .set({ name: sql`${productOptions.id}::text` })
      .where(eq(productOptions.id, option.id));
    await tx
      .update(productOptionValues)
      .set({ value: sql`${productOptionValues.id}::text` })
      .where(eq(productOptionValues.optionId, option.id));
    const removed = option.values.filter(({ id }) => !keptValueIds.has(id)).map(({ id }) => id);
    if (removed.length > 0) {
      await tx.delete(productOptionValues).where(inArray(productOptionValues.id, removed));
    }
  }

  const saved: SavedOption[] = [];
  for (const [position, { id, name, values }] of options.entries()) {
    const old = previous.find((option) => option.id === id);
    const [option] = old
      ? await tx
          .update(productOptions)
          .set({ name, position })
          .where(eq(productOptions.id, old.id))
          .returning()
      : await tx.insert(productOptions).values({ productId, name, position }).returning();
    const valueIds: string[] = [];
    for (const [position, { id, value }] of values.entries()) {
      const oldValue = old?.values.find((candidate) => candidate.id === id);
      const [row] = oldValue
        ? await tx
            .update(productOptionValues)
            .set({ value, position })
            .where(eq(productOptionValues.id, oldValue.id))
            .returning()
        : await tx
            .insert(productOptionValues)
            .values({ optionId: option!.id, value, position })
            .returning();
      valueIds.push(row!.id);
    }
    saved.push({ id: option!.id, kept: !!old, valueIds });
  }
  return saved;
}

/** Every combination, as a value id by option id. */
function combinations(options: SavedOption[]): Map<string, string>[] {
  return combine(
    options.map(({ id, valueIds }) => valueIds.map((valueId) => [id, valueId] as const)),
  ).map((pairs) => new Map(pairs));
}

/** Changes the prices and stock of a Product's Variants, by Variant id. */
export async function updateVariants(
  productId: string,
  inputs: Map<string, VariantInput>,
): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    if (!(await lockProduct(tx, productId))) return false;
    const existing = await tx
      .select({ id: variants.id })
      .from(variants)
      .where(eq(variants.productId, productId));
    for (const { id } of existing) {
      const input = inputs.get(id);
      if (input) await tx.update(variants).set(input).where(eq(variants.id, id));
    }
    return true;
  });
}

/**
 * Changes the image of a Variant, and gives the same image to others: "all" of the Product's
 * Variants, or those that have the option value with this id. They share one image row.
 */
export async function setVariantImage(
  productId: string,
  variantId: string,
  image: ImageChange,
  shareWith?: "all" | (string & {}),
): Promise<boolean> {
  return getDb().transaction(async (tx) => {
    if (!(await lockProduct(tx, productId))) return false;
    const all = await tx.query.variants.findMany({
      where: eq(variants.productId, productId),
      with: { optionValues: true },
    });
    const variant = all.find(({ id }) => id === variantId);
    if (!variant) return false;

    const targets = all.filter(
      ({ id, optionValues }) =>
        id === variantId ||
        shareWith === "all" ||
        optionValues.some(({ optionValueId }) => optionValueId === shareWith),
    );
    const imageId = image ? await addImage(tx, image) : image === null ? null : variant.imageId;
    await tx
      .update(variants)
      .set({ imageId })
      .where(
        and(
          eq(variants.productId, productId),
          inArray(
            variants.id,
            targets.map(({ id }) => id),
          ),
        ),
      );
    // An image that takes the place of the Main Image everywhere is the main one from now on.
    const [product] = await tx
      .select({ mainImageId: products.mainImageId })
      .from(products)
      .where(eq(products.id, productId));
    const hasMainImage = (variant: { imageId: string | null }) =>
      product!.mainImageId !== null && variant.imageId === product!.mainImageId;
    if (
      imageId &&
      targets.some(hasMainImage) &&
      !all.some((variant) => hasMainImage(variant) && !targets.includes(variant))
    ) {
      await tx.update(products).set({ mainImageId: imageId }).where(eq(products.id, productId));
    }
    await deleteUnusedImages(
      tx,
      targets.map(({ imageId }) => imageId),
    );
    return true;
  });
}

/** The option values of a Variant, in the order of the options. Empty for a default Variant. */
export function variantOptions(
  { options }: Pick<ProductDetails, "options">,
  { optionValues }: Pick<ProductDetails["variants"][number], "optionValues">,
): { name: string; value: string }[] {
  const ids = new Set(optionValues.map(({ optionValueId }) => optionValueId));
  return options.flatMap(({ name, values }) =>
    values.filter(({ id }) => ids.has(id)).map(({ value }) => ({ name, value })),
  );
}

/** The different images of a Product, each named by what its Variants have in common. */
export function productImages(
  product: Pick<ProductDetails, "options" | "variants">,
): { id: string; name: string }[] {
  const ids = new Set(product.variants.flatMap(({ imageId }) => imageId ?? []));
  return [...ids].map((id) => {
    const [first, ...others] = product.variants
      .filter(({ imageId }) => imageId === id)
      .map((variant) => variantOptions(product, variant));
    const common = first!.filter(({ name, value }) =>
      others.every((options) =>
        options.some((option) => option.name === name && option.value === value),
      ),
    );
    return {
      id,
      name:
        common.length > 0 ? joinOptions(common) : `${joinOptions(first!)} ועוד ${others.length}`,
    };
  });
}

/** Joins option values to one name: "M / אדום". */
export function joinOptions(options: { value: string }[]): string {
  return options.map(({ value }) => value).join(" / ");
}

export function variantName(...args: Parameters<typeof variantOptions>): string {
  return joinOptions(variantOptions(...args));
}
