import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { imageUrl } from "@/catalog/images";
import { priceToInput } from "@/catalog/price";
import { findProduct } from "@/catalog/products";
import { stockToInput } from "@/catalog/stock-input";
import { productImages, variantName } from "@/catalog/variants";
import styles from "../../../../admin.module.css";
import { saveVariants } from "../../actions";
import { VariantsForm } from "./variants-form";

export const metadata: Metadata = { title: "וריאנטים" };

export default async function VariantsPage({
  params,
  searchParams,
}: PageProps<"/admin/products/[id]/variants">) {
  await requireMerchant();
  const [product, { options, image }] = await Promise.all([
    params.then(({ id }) => findProduct(id)),
    searchParams,
  ]);
  if (!product) notFound();
  if (product.options.length === 0) redirect(`/admin/products/${product.id}`);

  return (
    <>
      <p>
        <Link href={`/admin/products/${product.id}`}>חזרה אל {product.name}</Link>
      </p>
      <div className={styles.titleRow}>
        <h1>וריאנטים: {product.name}</h1>
        <Link href={`/admin/products/${product.id}/options`} className={styles.secondary}>
          עריכת האפשרויות
        </Link>
      </div>
      {(options || image) && (
        <p role="status" className={styles.notice}>
          {options ? "האפשרויות נשמרו. עכשיו אפשר לעדכן מחיר, תמונה וכמות." : "התמונה נשמרה."}
        </p>
      )}
      {productImages(product).length > 1 && (
        <p className={styles.hint}>
          את התמונה הראשית של המוצר בוחרים{" "}
          <Link href={`/admin/products/${product.id}#main-image`}>בעמוד עריכת המוצר</Link>.
        </p>
      )}
      <VariantsForm
        action={saveVariants.bind(null, product.id)}
        variants={product.variants.map((variant) => ({
          id: variant.id,
          name: variantName(product, variant),
          price: priceToInput(variant.price),
          compareAtPrice:
            variant.compareAtPrice === null ? "" : priceToInput(variant.compareAtPrice),
          stock: stockToInput(variant.stock),
          imageUrl: variant.imageId ? imageUrl(variant.imageId) : undefined,
          imageHref: `/admin/products/${product.id}/variants/${variant.id}`,
        }))}
      />
    </>
  );
}
