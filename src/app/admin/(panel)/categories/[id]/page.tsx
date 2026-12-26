import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { findCategory } from "@/catalog/categories";
import { listProducts } from "@/catalog/products";
import styles from "../../../admin.module.css";
import { saveCategory } from "../actions";
import { CategoryForm } from "../category-form";

export const metadata: Metadata = { title: "עריכת קטגוריה" };

export default async function EditCategoryPage({ params }: PageProps<"/admin/categories/[id]">) {
  await requireMerchant();
  const [category, products] = await Promise.all([
    params.then(({ id }) => findCategory(id)),
    listProducts(),
  ]);
  if (!category) notFound();

  return (
    <>
      <div className={styles.titleRow}>
        <h1>עריכת קטגוריה</h1>
        <Link href={`/admin/categories/${category.id}/delete`} className={styles.danger}>
          מחיקת הקטגוריה
        </Link>
      </div>
      <CategoryForm
        action={saveCategory.bind(null, category.id)}
        initialValues={{
          name: category.name,
          slug: category.slug,
          productIds: category.productCategories.map(({ productId }) => productId),
        }}
        products={products.map(({ id, name }) => ({ id, name }))}
      />
    </>
  );
}
