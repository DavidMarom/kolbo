import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { imageUrl } from "@/catalog/images";
import { listProducts } from "@/catalog/products";
import { Price } from "./price";
import styles from "./products.module.css";

export const metadata: Metadata = { title: "מוצרים" };

export default async function ProductsPage() {
  await connection();
  const products = await listProducts();
  return (
    <main>
      <h1>מוצרים</h1>
      {products.length === 0 ? (
        <p>עדיין אין מוצרים בחנות.</p>
      ) : (
        <ul className={styles.grid}>
          {products.map(({ id, name, slug, variants: [variant] }) => (
            <li key={id} className={styles.card}>
              {variant?.imageId && (
                // No alt text, because the Product's name is right below.
                <div className={styles.image}>
                  <Image src={imageUrl(variant.imageId)} alt="" fill unoptimized />
                </div>
              )}
              <h2>
                <Link href={`/products/${slug}`}>{name}</Link>
              </h2>
              {variant && <Price variant={variant} />}
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
