import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { listAddOnChoices } from "@/catalog/add-ons";
import { listCategories } from "@/catalog/categories";
import { imageUrl } from "@/catalog/images";
import { priceToInput } from "@/catalog/price";
import { findProduct } from "@/catalog/products";
import { summarizeVariants } from "@/catalog/summary";
import { stockKey, stockToInput } from "@/catalog/stock-input";
import { productImages, variantOptions } from "@/catalog/variants";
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

  const otherProducts = await listAddOnChoices(product.id);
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
                },
          mainImageId: summarizeVariants(product.variants, product.mainImageId).imageId ?? "",
          stock: null,
          addOns: null,
        }}
        savedStock={{
          options: product.options.map(({ id, name, values }) => ({
            id,
            name,
            values: values.map(({ id, value }) => ({ id, value })),
          })),
          stocks: Object.fromEntries(
            product.variants.map((variant) => [
              stockKey(variantOptions(product, variant).map(({ value }) => value)),
              stockToInput(variant.stock),
            ]),
          ),
        }}
        savedImageUrl={variant?.imageId ? imageUrl(variant.imageId) : undefined}
        images={productImages(product).map(({ id, name }) => ({ id, name, url: imageUrl(id) }))}
        categories={categories}
        savedAddOns={product.addOns.map(({ addOnProductId, discountPercent }) => ({
          productId: addOnProductId,
          discountPercent: String(discountPercent),
        }))}
        otherProducts={otherProducts}
      >
        <section className={styles.panel} aria-labelledby="options-title">
          <h3 id="options-title">שילובים ואפשרויות</h3>
          {hasOptions ? (
            <>
              <ul>
                {product.options.map(({ id, name, values }) => (
                  <li key={id}>
                    {name}: {values.map(({ value }) => value).join(", ")}
                  </li>
                ))}
              </ul>
              <p>
                צבע, מידה וכמות אפשר לשנות גם כאן בטופס. מחיר ותמונה נקבעים לכל שילוב בנפרד, בעמוד
                השילובים.
              </p>
              <div className={styles.actions}>
                <Link href={`/admin/products/${product.id}/variants`} className={styles.secondary}>
                  מחירים, תמונות וכמויות ({product.variants.length} שילובים)
                </Link>
                <Link href={`/admin/products/${product.id}/options`} className={styles.secondary}>
                  עריכת האפשרויות
                </Link>
              </div>
            </>
          ) : (
            <>
              <p>צבע ומידה בוחרים בטופס שכאן. אפשר להוסיף גם אפשרות אחרת, למשל חומר או טעם.</p>
              <Link href={`/admin/products/${product.id}/options`} className={styles.secondary}>
                הוספת אפשרות אחרת
              </Link>
            </>
          )}
        </section>
      </ProductForm>
    </>
  );
}
