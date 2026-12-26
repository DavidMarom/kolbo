import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { imageUrl } from "@/catalog/images";
import { findProductBySlug } from "@/catalog/products";
import { Price } from "../price";
import styles from "../products.module.css";

// The page and its metadata share one query.
const getProduct = cache(async (params: PageProps<"/products/[slug]">["params"]) => {
  const { slug } = await params;
  let decoded: string;
  try {
    // Next.js passes a Hebrew slug percent-encoded, as it is in the address.
    decoded = decodeURIComponent(slug);
  } catch {
    notFound();
  }
  return (await findProductBySlug(decoded)) ?? notFound();
});

export async function generateMetadata({
  params,
}: PageProps<"/products/[slug]">): Promise<Metadata> {
  const { name, description } = await getProduct(params);
  return { title: name, description: description || undefined };
}

export default async function ProductPage({ params }: PageProps<"/products/[slug]">) {
  const { name, description, variants } = await getProduct(params);
  const [variant] = variants;
  return (
    <main>
      <p>
        <Link href="/products">לכל המוצרים</Link>
      </p>
      <h1>{name}</h1>
      {variant?.imageId && (
        <div className={`${styles.image} ${styles.productImage}`}>
          <Image src={imageUrl(variant.imageId)} alt={name} fill unoptimized loading="eager" />
        </div>
      )}
      {variant && <Price variant={variant} />}
      {description && <p className={styles.description}>{description}</p>}
    </main>
  );
}
