import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  primaryKey,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { agorot, createdAt, id, updatedAt } from "./columns";
import { images } from "./images";

export const products = pgTable(
  "products",
  {
    id: id(),
    name: text().notNull(),
    slug: text().notNull().unique(),
    description: text().notNull().default(""),
    /** The Main Image: one of the images of its Variants. Null means the first one. */
    mainImageId: uuid().references(() => images.id, { onDelete: "set null" }),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    index("products_main_image_id_idx").on(t.mainImageId),
    check("products_slug_not_empty", sql`${t.slug} <> ''`),
  ],
);

export const categories = pgTable(
  "categories",
  {
    id: id(),
    name: text().notNull(),
    slug: text().notNull().unique(),
    position: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [check("categories_slug_not_empty", sql`${t.slug} <> ''`)],
);

export const productCategories = pgTable(
  "product_categories",
  {
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    categoryId: uuid()
      .notNull()
      .references(() => categories.id, { onDelete: "cascade" }),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.categoryId] }),
    index("product_categories_category_id_idx").on(t.categoryId),
  ],
);

/** An Add-on: a Product offered at a discount to whoever buys another Product. */
export const productAddOns = pgTable(
  "product_add_ons",
  {
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    addOnProductId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    /** Off the Add-on's current price. */
    discountPercent: integer().notNull(),
    position: integer().notNull().default(0),
  },
  (t) => [
    primaryKey({ columns: [t.productId, t.addOnProductId] }),
    index("product_add_ons_add_on_product_id_idx").on(t.addOnProductId),
    check("product_add_ons_not_itself", sql`${t.productId} <> ${t.addOnProductId}`),
    check("product_add_ons_discount_percent_valid", sql`${t.discountPercent} between 1 and 100`),
  ],
);

/** An option a Product is sold by, such as Size or Color. */
export const productOptions = pgTable(
  "product_options",
  {
    id: id(),
    productId: uuid()
      .notNull()
      .references(() => products.id, { onDelete: "cascade" }),
    name: text().notNull(),
    position: integer().notNull().default(0),
  },
  (t) => [
    unique("product_options_product_id_name_unique").on(t.productId, t.name),
    // Target of the composite foreign key in variant_option_values.
    unique("product_options_id_product_id_unique").on(t.id, t.productId),
  ],
);

/** One value of an option, such as M or Red. */
export const productOptionValues = pgTable(
  "product_option_values",
  {
    id: id(),
    optionId: uuid()
      .notNull()
      .references(() => productOptions.id, { onDelete: "cascade" }),
    value: text().notNull(),
    position: integer().notNull().default(0),
  },
  (t) => [
    unique("product_option_values_option_id_value_unique").on(t.optionId, t.value),
    // Target of the composite foreign key in variant_option_values.
    unique("product_option_values_id_option_id_unique").on(t.id, t.optionId),
  ],
);

/**
 * To delete a Product, delete its Variants first, in the same transaction. Postgres refuses the
 * other order, because the Variants still use the Product's option values.
 */
export const variants = pgTable(
  "variants",
  {
    id: id(),
    productId: uuid()
      .notNull()
      .references(() => products.id),
    /**
     * Identifies the option values, so a Product can't have the same combination twice.
     * Always set it with variantCombinationKey(). The default Variant has "".
     */
    combinationKey: text().notNull().default(""),
    price: agorot().notNull(),
    compareAtPrice: agorot(),
    imageId: uuid().references(() => images.id, { onDelete: "set null" }),
    /** How many are left to sell. Null means that the Merchant set no limit. */
    stock: integer(),
    /** Follows `stock`, so it is never written. */
    outOfStock: boolean()
      .notNull()
      .generatedAlwaysAs(sql`coalesce(stock = 0, false)`),
    position: integer().notNull().default(0),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
  },
  (t) => [
    unique("variants_product_id_combination_key_unique").on(t.productId, t.combinationKey),
    // Target of the composite foreign key in variant_option_values.
    unique("variants_id_product_id_unique").on(t.id, t.productId),
    index("variants_image_id_idx").on(t.imageId),
    check("variants_stock_not_negative", sql`${t.stock} >= 0`),
    check("variants_price_not_negative", sql`${t.price} >= 0`),
    check("variants_compare_at_price_above_price", sql`${t.compareAtPrice} > ${t.price}`),
  ],
);

/**
 * The option values that make up a Variant, at most one per option. The composite foreign keys
 * guarantee that the Variant, the option and the value all belong to the same Product. An option
 * or a value can't be deleted while a Variant uses it.
 */
export const variantOptionValues = pgTable(
  "variant_option_values",
  {
    variantId: uuid().notNull(),
    productId: uuid().notNull(),
    optionId: uuid().notNull(),
    optionValueId: uuid().notNull(),
  },
  (t) => [
    primaryKey({ columns: [t.variantId, t.optionId] }),
    index("variant_option_values_option_value_id_idx").on(t.optionValueId),
    foreignKey({
      name: "variant_option_values_variant_fk",
      columns: [t.variantId, t.productId],
      foreignColumns: [variants.id, variants.productId],
    }).onDelete("cascade"),
    foreignKey({
      name: "variant_option_values_option_fk",
      columns: [t.optionId, t.productId],
      foreignColumns: [productOptions.id, productOptions.productId],
    }),
    foreignKey({
      name: "variant_option_values_option_value_fk",
      columns: [t.optionValueId, t.optionId],
      foreignColumns: [productOptionValues.id, productOptionValues.optionId],
    }),
  ],
);

/** The value of variants.combinationKey for a set of product_option_values ids, in any order. */
export function variantCombinationKey(optionValueIds: string[]): string {
  return [...optionValueIds].sort().join(",");
}
