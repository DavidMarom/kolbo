import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { listCategories } from "@/catalog/categories";
import styles from "../../../admin.module.css";
import { saveProduct } from "../actions";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "הוספת מוצר" };

export default async function NewProductPage() {
  await requireMerchant();
  const categories = await listCategories();
  return (
    <>
      <h1>הוספת מוצר</h1>
      <p className={styles.hint}>מידות, צבעים ואפשרויות אחרות מוסיפים אחרי שמירת המוצר.</p>
      <ProductForm action={saveProduct.bind(null, null)} categories={categories} />
    </>
  );
}
