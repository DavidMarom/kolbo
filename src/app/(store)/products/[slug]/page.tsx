import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { decodeSlug } from "@/app/slug-param";
import { listAvailableAddOns } from "@/catalog/add-ons";
import { imageUrl } from "@/catalog/images";
import { orderLimit } from "@/cart/lines";
import { findProductBySlug } from "@/catalog/products";
import styles from "../products.module.css";
import { VariantPicker } from "../variant-picker";

// The page and its metadata share one query.
const getProduct = cache(async (params: PageProps<"/products/[slug]">["params"]) => {
  const { slug } = await params;
  return (await findProductBySlug(decodeSlug(slug))) ?? notFound();
});

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { name, description } = await getProduct(params);
  return { title: name, description: description || undefined };
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { id, name, description, variants, mainImageId, options, productCategories } =
    await getProduct(params);
  const addOns = await listAvailableAddOns(id);
  return (
    <main>
      <VariantPicker
        productName={name}
        options={options.map(({ id, name, values }) => ({
          id,
          name,
          values: values.map(({ id, value }) => ({ id, value })),
        }))}
        mainImageUrl={mainImageId ? imageUrl(mainImageId) : undefined}
        variants={variants.map(
          ({ id, price, compareAtPrice, stock, outOfStock, imageId, optionValues }) => ({
            id,
            price,
            compareAtPrice,
            outOfStock,
            maxQuantity: orderLimit(stock),
            imageUrl: imageId ? imageUrl(imageId) : undefined,
            valueIds: optionValues.map(({ optionValueId }) => optionValueId),
          }),
        )}
        addOns={addOns.map(({ imageId, ...addOn }) => ({
          ...addOn,
          imageUrl: imageId ? imageUrl(imageId) : undefined,
        }))}
      >
        {description && <p className={styles.description}>{description}</p>}
        {productCategories.length > 0 && (
          <nav aria-label="הקטגוריות של המוצר" className={styles.productCategories}>
            עוד מוצרים:
            {productCategories.map(({ category }) => (
              <Link key={category.id} href={`/categories/${category.slug}`}>
                {category.name}
              </Link>
            ))}
          </nav>
        )}
      </VariantPicker>
    </main>
  );
}
