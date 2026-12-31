import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { listAddOnChoices } from "@/catalog/add-ons";
import { listCategories } from "@/catalog/categories";
import { saveProduct } from "../actions";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "הוספת מוצר" };

export default async function NewProductPage() {
  await requireMerchant();
  const [categories, otherProducts] = await Promise.all([listCategories(), listAddOnChoices()]);
  return (
    <>
      <h1>הוספת מוצר</h1>
      <ProductForm
        action={saveProduct.bind(null, null)}
        categories={categories}
        otherProducts={otherProducts}
      />
    </>
  );
}
