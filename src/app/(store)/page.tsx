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
const DEALS_SHOWN = 2;

/** Built from the catalog alone, until the Merchant can arrange Sections. */
export default async function HomePage() {
  await connection();
  const [products, settings] = await Promise.all([listProducts(), getStore()]);
  const { name, theme, featuredProductId } = settings;
  const title = <h1 className={store.visuallyHidden}>{name}</h1>;
  const banner = settings.bannerEnabled && settings.bannerImageId && (
    <Banner settings={settings} products={products} />
  );
  const empty = products.length === 0 && (
    <p className={styles.empty}>עדיין אין מוצרים בחנות.</p>
  );

  if (theme === "catalog") {
    return (
      <main>
        {title}
        <CategoryNav />
        <div className={styles.catalog}>
          {banner}
          {empty}
          <Deals products={products} />
          {products.length > 0 && (
            <section aria-labelledby="products">
              <h2 id="products">כל המוצרים</h2>
              <ProductGrid products={products} heading="h3" />
            </section>
          )}
        </div>
      </main>
    );
  }

  // The Merchant's choice, or the newest Product, out of those with an image that can be bought.
  const candidates = summarize(products).filter(
    ({ imageId, variant }) => imageId && variant && !variant.outOfStock,
  );
  const chosen = candidates.find(({ id }) => id === featuredProductId);
  const featured = banner ? undefined : (chosen ?? candidates[0]);
  const others = products.filter(({ id }) => id !== featured?.id).slice(0, PRODUCTS_SHOWN);
  return (
    <main className={store.home}>
      {title}
      {banner}
      {featured && <Hero product={featured} label={chosen ? "מומלץ בחנות" : "חדש בחנות"} />}
      {theme === "colorful" ? (
        <CategoryTiles products={products} />
      ) : (
        <div className={styles.categoryNav}>
          <CategoryNav />
        </div>
      )}
      {empty}
      {others.length > 0 && (
        <section className={styles.products} aria-labelledby="products">
          <div className={styles.titleRow}>
            <h2 id="products">{theme === "colorful" ? "הכי חדשים" : "המוצרים שלנו"}</h2>
            <Link href="/products">לכל המוצרים</Link>
          </div>
          <ProductGrid products={others} heading="h3" />
        </section>
      )}
      {theme === "quiet" && <CategoryTitles />}
    </main>
  );
}

type Products = Awaited<ReturnType<typeof listProducts>>;

const summarize = (products: Products) =>
  products.map((product) => ({
    ...product,
    ...summarizeVariants(product.variants, product.mainImageId),
  }));

type HeroProps = { product: ReturnType<typeof summarize>[number]; label: string };

function Hero({ product, label }: HeroProps) {
  const { name, slug, imageId, variant, from } = product;
  return (
    <section className={styles.hero} aria-labelledby="featured">
      <div className={styles.heroImage}>
        {/* No alt text, because the Product's name is right next to it. */}
        <Image src={imageUrl(imageId!)} alt="" fill unoptimized loading="eager" />
      </div>
      <div className={styles.heroText}>
        <p>{label}</p>
        <h2 id="featured">{name}</h2>
        <Price variant={variant!} from={from} />
        <Link
          href={`/products/${slug}`}
          className={styles.heroLink}
          aria-label={`לפרטים: ${name}`}
        >
          לפרטים
        </Link>
      </div>
    </section>
  );
}

type BannerProps = { settings: Awaited<ReturnType<typeof getStore>>; products: Products };

/** The Homepage Banner, in place of the Featured Product. */
async function Banner({ settings, products }: BannerProps) {
  const { bannerImageId, bannerTitle, bannerText, bannerButton } = settings;
  const { bannerProductId, bannerCategoryId } = settings;
  const categories = await getCategories();
  const product = products.find(({ id }) => id === bannerProductId);
  const category = categories.find(({ id }) => id === bannerCategoryId);
  const href = product
    ? `/products/${product.slug}`
    : category
      ? `/categories/${category.slug}`
      : "/products";
  return (
    <section className={styles.banner} aria-labelledby="banner">
      <div className={styles.bannerImage}>
        {/* No alt text, because the title next to it says what the banner is about. */}
        <Image src={imageUrl(bannerImageId!)} alt="" fill unoptimized loading="eager" />
      </div>
      <div className={styles.bannerText}>
        <h2 id="banner">{bannerTitle}</h2>
        {bannerText && <p>{bannerText}</p>}
        {bannerButton && (
          <Link href={href} className={styles.bannerLink}>
            {bannerButton}
          </Link>
        )}
      </div>
    </section>
  );
}

/** The Categories as big words, at the end of the quiet homepage. */
async function CategoryTitles() {
  const categories = await getCategories();
  if (categories.length === 0) return null;
  return (
    <nav className={styles.categories} aria-label="לפי קטגוריה">
      {categories.map(({ id, name, slug }) => (
        <Link key={id} href={`/categories/${slug}`}>
          {name}
        </Link>
      ))}
    </nav>
  );
}

/** The Categories as colored tiles, each with the image of its newest Product that has one. */
async function CategoryTiles({ products }: { products: Products }) {
  const categories = await getCategories();
  if (categories.length === 0) return null;
  const withImage = summarize(products).filter(({ imageId }) => imageId);
  return (
    <nav className={styles.tiles} aria-label="לפי קטגוריה">
      {categories.map(({ id, name, slug }) => {
        const product = withImage.find(({ productCategories }) =>
          productCategories.some(({ categoryId }) => categoryId === id),
        );
        return (
          <Link key={id} href={`/categories/${slug}`}>
            {name}
            {product && (
              <span className={styles.tileImage}>
                <Image src={imageUrl(product.imageId!)} alt="" fill unoptimized />
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}

/** The newest Products on sale that can be bought, at the top of the catalog homepage. */
function Deals({ products }: { products: Products }) {
  const deals = summarize(products)
    .filter(
      ({ imageId, variant, from }) =>
        imageId && variant?.compareAtPrice && !variant.outOfStock && !from,
    )
    .slice(0, DEALS_SHOWN);
  if (deals.length === 0) return null;
  return (
    <section aria-labelledby="deals">
      <h2 id="deals">במבצע עכשיו</h2>
      <div className={styles.deals}>
        {deals.map(({ id, name, slug, imageId, variant }) => (
          <div key={id} className={styles.deal}>
            <div className={styles.dealImage}>
              <Image src={imageUrl(imageId!)} alt="" fill unoptimized />
            </div>
            <div>
              <h3>
                <Link href={`/products/${slug}`}>{name}</Link>
              </h3>
              <Price variant={variant!} />
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
