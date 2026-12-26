import type { Metadata } from "next";
import { connection } from "next/server";
import { listProducts } from "@/catalog/products";
import { CategoryNav } from "./category-nav";
import { ProductGrid } from "./product-grid";

export const metadata: Metadata = { title: "מוצרים" };

export default async function ProductsPage() {
  await connection();
  const products = await listProducts();
  return (
    <main>
      <h1>מוצרים</h1>
      <CategoryNav />
      {products.length === 0 ? <p>עדיין אין מוצרים בחנות.</p> : <ProductGrid products={products} />}
    </main>
  );
}
