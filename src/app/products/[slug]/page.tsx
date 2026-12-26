import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { decodeSlug } from "@/app/slug-param";
import { imageUrl } from "@/catalog/images";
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
  const { name, description, variants, options, productCategories } = await getProduct(params);
  return (
    <main>
      <nav aria-label="קטגוריות">
        <ul className={styles.categories}>
          <li>
            <Link href="/products">כל המוצרים</Link>
          </li>
          {productCategories.map(({ category }) => (
            <li key={category.id}>
              <Link href={`/categories/${category.slug}`}>{category.name}</Link>
            </li>
          ))}
        </ul>
      </nav>
      <h1>{name}</h1>
      <VariantPicker
        productName={name}
        options={options.map(({ id, name, values }) => ({
          id,
          name,
          values: values.map(({ id, value }) => ({ id, value })),
        }))}
        variants={variants.map(
          ({ id, price, compareAtPrice, outOfStock, imageId, optionValues }) => ({
            id,
            price,
            compareAtPrice,
            outOfStock,
            imageUrl: imageId ? imageUrl(imageId) : undefined,
            valueIds: optionValues.map(({ optionValueId }) => optionValueId),
          }),
        )}
      />
      {description && <p className={styles.description}>{description}</p>}
    </main>
  );
}
