import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { imageUrl } from "@/catalog/images";
import { priceToInput } from "@/catalog/price";
import { findProduct } from "@/catalog/products";
import styles from "../../../admin.module.css";
import { saveProduct } from "../actions";
import { ProductForm } from "../product-form";

export const metadata: Metadata = { title: "עריכת מוצר" };

export default async function EditProductPage({ params }: PageProps<"/admin/products/[id]">) {
  await requireMerchant();
  const product = await findProduct((await params).id);
  if (!product) notFound();

  const [variant] = product.variants;
  return (
    <>
      <div className={styles.titleRow}>
        <h1>עריכת מוצר</h1>
        <Link href={`/admin/products/${product.id}/delete`} className={styles.danger}>
          מחיקת המוצר
        </Link>
      </div>
      <ProductForm
        action={saveProduct.bind(null, product.id)}
        initialValues={{
          name: product.name,
          description: product.description,
          slug: product.slug,
          price: variant ? priceToInput(variant.price) : "",
          compareAtPrice:
            variant && variant.compareAtPrice !== null ? priceToInput(variant.compareAtPrice) : "",
          outOfStock: variant?.outOfStock ?? false,
        }}
        savedImageUrl={variant?.imageId ? imageUrl(variant.imageId) : undefined}
      />
    </>
  );
}
