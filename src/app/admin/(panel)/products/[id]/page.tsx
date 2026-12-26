import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { listCategories } from "@/catalog/categories";
import { imageUrl } from "@/catalog/images";
import { priceToInput } from "@/catalog/price";
import { findProduct } from "@/catalog/products";
import styles from "../../../admin.module.css";
import { saveProduct } from "../actions";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "עריכת מוצר" };

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  await requireMerchant();
  const [product, categories] = await Promise.all([
    params.then(({ id }) => findProduct(id)),
    listCategories(),
  ]);
  if (!product) notFound();

  const hasOptions = product.options.length > 0;
  const [variant] = product.variants;
  return (
    <>
      <div className={styles.titleRow}>
        <h1>עריכת מוצר</h1>
        <Link href={`/admin/products/${product.id}/delete`} className={styles.danger}>
          מחיקת המוצר
        </Link>
      </div>
      <section className={styles.panel} aria-labelledby="options-title">
        <h2 id="options-title">מידות, צבעים ואפשרויות אחרות</h2>
        {hasOptions ? (
          <>
            <ul>
              {product.options.map(({ id, name, values }) => (
                <li key={id}>
                  {name}: {values.map(({ value }) => value).join(", ")}
                </li>
              ))}
            </ul>
            <p>המחיר, התמונה והמלאי נקבעים לכל וריאנט בנפרד.</p>
            <div className={styles.actions}>
              <Link href={`/admin/products/${product.id}/variants`} className={styles.secondary}>
                מחירים, תמונות ומלאי ({product.variants.length} וריאנטים)
              </Link>
              <Link href={`/admin/products/${product.id}/options`} className={styles.secondary}>
                עריכת האפשרויות
              </Link>
            </div>
          </>
        ) : (
          <>
            <p>למוצר שנמכר בכמה מידות או צבעים אפשר לקבוע מחיר, תמונה ומלאי לכל שילוב.</p>
            <Link href={`/admin/products/${product.id}/options`} className={styles.secondary}>
              הוספת אפשרויות
            </Link>
          </>
        )}
      </section>
      <ProductForm
        action={saveProduct.bind(null, product.id)}
        initialValues={{
          name: product.name,
          description: product.description,
          slug: product.slug,
          categoryIds: product.productCategories.map(({ categoryId }) => categoryId),
          variant:
            hasOptions || !variant
              ? null
              : {
                  price: priceToInput(variant.price),
                  compareAtPrice:
                    variant.compareAtPrice === null ? "" : priceToInput(variant.compareAtPrice),
                  outOfStock: variant.outOfStock,
                },
        }}
        savedImageUrl={variant?.imageId ? imageUrl(variant.imageId) : undefined}
        categories={categories}
      />
    </>
  );
}
