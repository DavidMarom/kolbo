import { relations } from "drizzle-orm";
import {
  categories,
  productAddOns,
  productCategories,
  productOptions,
  productOptionValues,
  products,
  variantOptionValues,
  variants,
} from "./catalog";
import { orderLines, orders } from "./orders";

// Used by Drizzle's relational queries only. They add nothing to the database.
export const productsRelations = relations(products, ({ many }) => ({
  variants: many(variants),
  options: many(productOptions),
  productCategories: many(productCategories),
  addOns: many(productAddOns, { relationName: "addOnsOfProduct" }),
}));

export const productAddOnsRelations = relations(productAddOns, ({ one }) => ({
  product: one(products, {
    relationName: "addOnsOfProduct",
    fields: [productAddOns.productId],
    references: [products.id],
  }),
  addOnProduct: one(products, {
    fields: [productAddOns.addOnProductId],
    references: [products.id],
  }),
}));

export const variantsRelations = relations(variants, ({ one, many }) => ({
  product: one(products, { fields: [variants.productId], references: [products.id] }),
  optionValues: many(variantOptionValues),
}));

export const variantOptionValuesRelations = relations(variantOptionValues, ({ one }) => ({
  variant: one(variants, {
    fields: [variantOptionValues.variantId],
    references: [variants.id],
  }),
}));

export const productOptionsRelations = relations(productOptions, ({ one, many }) => ({
  product: one(products, { fields: [productOptions.productId], references: [products.id] }),
  values: many(productOptionValues),
}));

export const productOptionValuesRelations = relations(productOptionValues, ({ one }) => ({
  option: one(productOptions, {
    fields: [productOptionValues.optionId],
    references: [productOptions.id],
  }),
}));

export const categoriesRelations = relations(categories, ({ many }) => ({
  productCategories: many(productCategories),
}));

export const productCategoriesRelations = relations(productCategories, ({ one }) => ({
  product: one(products, { fields: [productCategories.productId], references: [products.id] }),
  category: one(categories, {
    fields: [productCategories.categoryId],
    references: [categories.id],
  }),
}));

export const ordersRelations = relations(orders, ({ many }) => ({
  lines: many(orderLines),
}));

export const orderLinesRelations = relations(orderLines, ({ one }) => ({
  order: one(orders, { fields: [orderLines.orderId], references: [orders.id] }),
}));
