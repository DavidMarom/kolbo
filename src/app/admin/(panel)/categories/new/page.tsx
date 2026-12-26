import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { listProducts } from "@/catalog/products";
import { saveCategory } from "../actions";
import { CategoryForm } from "../category-form";

export const metadata: Metadata = { title: "הוספת קטגוריה" };

export default async function NewCategoryPage() {
  await requireMerchant();
  const products = await listProducts();
  return (
    <>
      <h1>הוספת קטגוריה</h1>
      <CategoryForm
        action={saveCategory.bind(null, null)}
        products={products.map(({ id, name }) => ({ id, name }))}
      />
    </>
  );
}
