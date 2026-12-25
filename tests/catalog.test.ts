import { eq } from "drizzle-orm";
import { beforeEach, expect, test } from "vitest";
import { getDb } from "@/db";
import {
  categories,
  images,
  productCategories,
  productOptions,
  productOptionValues,
  products,
  variantCombinationKey,
  variantOptionValues,
  variants,
} from "@/db/schema";
import { expectViolation, resetDb } from "./db";

const db = getDb();

beforeEach(resetDb);

async function addProduct(slug: string) {
  const [product] = await db.insert(products).values({ name: "חולצה", slug }).returning();
  return product!;
}

async function addOption(productId: string, name: string, values: string[]) {
  const [option] = await db.insert(productOptions).values({ productId, name }).returning();
  const rows = await db
    .insert(productOptionValues)
    .values(values.map((value, position) => ({ optionId: option!.id, value, position })))
    .returning();
  return { id: option!.id, values: rows };
}

test("a Product without options has exactly one default Variant", async () => {
  const product = await addProduct("חולצה-כחולה");
  const [variant] = await db
    .insert(variants)
    .values({ productId: product.id, price: 4990 })
    .returning();
  expect(variant).toMatchObject({ price: 4990, compareAtPrice: null, outOfStock: false });

  await expectViolation(
    db.insert(variants).values({ productId: product.id, price: 5990 }),
    "variants_product_id_combination_key_unique",
  );
});

test("a combination of option values can't repeat, whatever the order", async () => {
  const product = await addProduct("combination");
  const size = await addOption(product.id, "מידה", ["S", "M"]);
  const color = await addOption(product.id, "צבע", ["אדום"]);
  const [s, m] = size.values.map((v) => v.id);
  const red = color.values[0]!.id;
  const add = (ids: string[]) =>
    db
      .insert(variants)
      .values({ productId: product.id, price: 100, combinationKey: variantCombinationKey(ids) });

  await add([s!, red]);
  await add([m!, red]);
  await expectViolation(add([red, s!]), "variants_product_id_combination_key_unique");
});

test("a Variant only takes option values of its own Product, one per option", async () => {
  const shirt = await addProduct("shirt");
  const mug = await addProduct("mug");
  const size = await addOption(shirt.id, "מידה", ["S", "M"]);
  const color = await addOption(shirt.id, "צבע", ["אדום"]);
  const [shirtVariant] = await db
    .insert(variants)
    .values({ productId: shirt.id, price: 100 })
    .returning();
  const [mugVariant] = await db
    .insert(variants)
    .values({ productId: mug.id, price: 100 })
    .returning();
  const small = {
    variantId: shirtVariant!.id,
    productId: shirt.id,
    optionId: size.id,
    optionValueId: size.values[0]!.id,
  };

  await db.insert(variantOptionValues).values(small);
  await expectViolation(
    db.insert(variantOptionValues).values({ ...small, optionValueId: size.values[1]!.id }),
    "variant_option_values_variant_id_option_id_pk",
  );
  await expectViolation(
    db.insert(variantOptionValues).values({ ...small, variantId: mugVariant!.id }),
    "variant_option_values_variant_fk",
  );
  await expectViolation(
    db
      .insert(variantOptionValues)
      .values({ ...small, variantId: mugVariant!.id, productId: mug.id }),
    "variant_option_values_option_fk",
  );
  await expectViolation(
    db.insert(variantOptionValues).values({ ...small, optionId: color.id }),
    "variant_option_values_option_value_fk",
  );

  await expectViolation(
    db.delete(productOptionValues).where(eq(productOptionValues.id, small.optionValueId)),
    "variant_option_values_option_value_fk",
  );
});

test("a Product is deleted after its Variants, and its Categories stay", async () => {
  const product = await addProduct("deleted");
  const size = await addOption(product.id, "מידה", ["S"]);
  const [variant] = await db
    .insert(variants)
    .values({ productId: product.id, price: 100 })
    .returning();
  await db.insert(variantOptionValues).values({
    variantId: variant!.id,
    productId: product.id,
    optionId: size.id,
    optionValueId: size.values[0]!.id,
  });
  const [category] = await db
    .insert(categories)
    .values({ name: "חולצות", slug: "חולצות" })
    .returning();
  await db.insert(productCategories).values({ productId: product.id, categoryId: category!.id });

  await expectViolation(
    db.delete(products).where(eq(products.id, product.id)),
    "variants_product_id_products_id_fk",
  );
  await db.delete(variants).where(eq(variants.productId, product.id));
  await db.delete(products).where(eq(products.id, product.id));

  expect(await db.$count(variantOptionValues, eq(variantOptionValues.productId, product.id))).toBe(0);
  expect(await db.$count(productOptions, eq(productOptions.productId, product.id))).toBe(0);
  expect(await db.$count(productCategories)).toBe(0);
  expect(await db.$count(categories)).toBe(1);
});

test("slugs are unique", async () => {
  await addProduct("כובע");
  await expectViolation(addProduct("כובע"), "products_slug_unique");
});

test("the Compare-at Price is higher than the price", async () => {
  const product = await addProduct("sale");
  await expectViolation(
    db.insert(variants).values({ productId: product.id, price: 100, compareAtPrice: 100 }),
    "variants_compare_at_price_above_price",
  );
  await db.insert(variants).values({ productId: product.id, price: 100, compareAtPrice: 150 });
});

test("an image is stored in the database or in the bucket, not both", async () => {
  const data = Buffer.from([0, 1, 255]);
  const [image] = await db.insert(images).values({ contentType: "image/png", data }).returning();
  expect(image!.data).toEqual(data);

  await expectViolation(
    db.insert(images).values({ contentType: "image/png" }),
    "images_one_location",
  );
  await expectViolation(
    db.insert(images).values({ contentType: "image/png", data, bucketKey: "a.png" }),
    "images_one_location",
  );
});
