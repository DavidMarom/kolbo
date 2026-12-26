import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { saveProduct } from "../actions";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "הוספת מוצר" };

export default async function NewProductPage() {
  await requireMerchant();
  return (
    <>
      <h1>הוספת מוצר</h1>
      <ProductForm action={saveProduct.bind(null, null)} />
    </>
  );
}
