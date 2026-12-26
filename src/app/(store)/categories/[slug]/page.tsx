import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { cache } from "react";
import { CategoryNav } from "@/app/(store)/products/category-nav";
import { ProductGrid } from "@/app/(store)/products/product-grid";
import { decodeSlug } from "@/app/slug-param";
import { findCategoryBySlug } from "@/catalog/categories";
import { listProducts } from "@/catalog/products";

// The page and its metadata share one query.
const getCategory = cache(async (params: PageProps<"/categories/[slug]">["params"]) => {
  const { slug } = await params;
  return (await findCategoryBySlug(decodeSlug(slug))) ?? notFound();
});

export async function generateMetadata({
  params,
}: PageProps<"/categories/[slug]">): Promise<Metadata> {
  return { title: (await getCategory(params)).name };
}

export default async function CategoryPage({ params }: PageProps<"/categories/[slug]">) {
  const { id, name } = await getCategory(params);
  const products = await listProducts(id);
  return (
    <main>
      <h1>{name}</h1>
      <CategoryNav currentId={id} />
      {products.length === 0 ? (
        <p>עדיין אין מוצרים בקטגוריה הזאת.</p>
      ) : (
        <ProductGrid products={products} />
      )}
    </main>
  );
}
