import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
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
