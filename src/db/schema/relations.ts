import { relations } from "drizzle-orm";
import { products, variants } from "./catalog";

// Used by Drizzle's relational queries only. They add nothing to the database.
export const productsRelations = relations(products, ({ many }) => ({
  variants: many(variants),
}));

export const variantsRelations = relations(variants, ({ one }) => ({
  product: one(products, { fields: [variants.productId], references: [products.id] }),
}));
