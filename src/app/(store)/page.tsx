import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { imageUrl } from "@/catalog/images";
import { listProducts } from "@/catalog/products";
import { summarizeVariants } from "@/catalog/summary";
import { getStore } from "@/store/settings";
import styles from "./home.module.css";
import { CategoryNav, getCategories } from "./products/category-nav";
import { Price } from "./products/price";
import { ProductGrid } from "./products/product-grid";
import store from "./store.module.css";

const PRODUCTS_SHOWN = 8;

/** Built from the catalog alone, until the Merchant can arrange Sections. */
export default async function HomePage() {
  await connection();
  const [products, categories, { name }] = await Promise.all([
    listProducts(),
    getCategories(),
    getStore(),
  ]);
  // The newest Product that has something to show and can be bought.
  const featured = products
    .map((product) => ({ ...product, ...summarizeVariants(product.variants) }))
    .find(({ imageId, variant }) => imageId && variant && !variant.outOfStock);
  const others = products.filter(({ id }) => id !== featured?.id).slice(0, PRODUCTS_SHOWN);

  return (
    <main className={store.home}>
      <h1 className={store.visuallyHidden}>{name}</h1>
      {featured && (
        <section className={styles.hero} aria-labelledby="featured">
          <div className={styles.heroImage}>
            {/* No alt text, because the Product's name is right next to it. */}
            <Image src={imageUrl(featured.imageId!)} alt="" fill unoptimized loading="eager" />
          </div>
          <div className={styles.heroText}>
            <p>חדש בחנות</p>
            <h2 id="featured">{featured.name}</h2>
            <Price variant={featured.variant!} from={featured.from} />
            <Link
              href={`/products/${featured.slug}`}
              className={styles.heroLink}
              aria-label={`לפרטים: ${featured.name}`}
            >
              לפרטים
            </Link>
          </div>
        </section>
      )}
      <div className={styles.categoryNav}>
        <CategoryNav />
      </div>
      {products.length === 0 && <p className={styles.empty}>עדיין אין מוצרים בחנות.</p>}
      {others.length > 0 && (
        <section className={styles.products} aria-labelledby="products">
          <div className={styles.titleRow}>
            <h2 id="products">המוצרים שלנו</h2>
            <Link href="/products">לכל המוצרים</Link>
          </div>
          <ProductGrid products={others} heading="h3" />
        </section>
      )}
      {categories.length > 0 && (
        <nav className={styles.categories} aria-label="לפי קטגוריה">
          {categories.map(({ id, name, slug }) => (
            <Link key={id} href={`/categories/${slug}`}>
              {name}
            </Link>
          ))}
        </nav>
      )}
    </main>
  );
}
