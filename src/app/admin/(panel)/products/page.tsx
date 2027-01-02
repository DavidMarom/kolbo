import Image from "next/image";
import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { imageUrl } from "@/catalog/images";
import { formatPrice } from "@/catalog/price";
import { listProducts } from "@/catalog/products";
import { summarizeVariants } from "@/catalog/summary";
import styles from "../../admin.module.css";

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireMerchant();
  const [{ added, updated, deleted }, products] = await Promise.all([searchParams, listProducts()]);
  const savedProduct = products.find(({ id }) => id === (added ?? updated));

  return (
    <>
      <div className={styles.titleRow}>
        <h1>מוצרים</h1>
        <Link href="/admin/products/new" className={styles.primary}>
          הוספת מוצר
        </Link>
      </div>
      {savedProduct && (
        <p role="status" className={styles.notice}>
          המוצר &quot;{savedProduct.name}&quot; {added ? "נוסף ומופיע בחנות" : "עודכן"}.{" "}
          <Link href={`/products/${savedProduct.slug}`}>לצפייה בחנות</Link>
          {added && savedProduct.variants.length > 1 && (
            <>
              {" · "}
              <Link href={`/admin/products/${savedProduct.id}/variants`}>
                מחיר ותמונה לכל שילוב
              </Link>
            </>
          )}
        </p>
      )}
      {deleted && (
        <p role="status" className={styles.notice}>
          המוצר נמחק.
        </p>
      )}
      {products.length === 0 ? (
        <p>עדיין אין מוצרים בחנות.</p>
      ) : (
        <div className={styles.scroll}>
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">תמונה</th>
                <th scope="col">שם</th>
                <th scope="col">מחיר</th>
                <th scope="col">מלאי</th>
                <th scope="col" className={styles.wideOnly}>קטגוריות</th>
                <th scope="col">פעולות</th>
              </tr>
            </thead>
            <tbody>
              {products.map(({ id, name, slug, variants, mainImageId, productCategories }) => {
                const { variant, from, imageId } = summarizeVariants(variants, mainImageId);
                const outOfStock = variants.filter((variant) => variant.outOfStock).length;
                return (
                  <tr key={id}>
                    <td>
                      <div className={styles.thumbnail}>
                        {imageId && <Image src={imageUrl(imageId)} alt="" fill unoptimized />}
                      </div>
                    </td>
                    <td>
                      <Link href={`/admin/products/${id}`}>{name}</Link>
                      {variants.length > 1 && (
                        <div className={styles.hint}>
                          <Link href={`/admin/products/${id}/variants`}>
                            {variants.length} וריאנטים
                          </Link>
                        </div>
                      )}
                    </td>
                    <td>
                      {from && "החל מ־"}
                      {variant && formatPrice(variant.price)}
                    </td>
                    <td>
                      {outOfStock === 0
                        ? describeStock(variants)
                        : outOfStock === variants.length
                          ? "אזל מהמלאי"
                          : `אזלו ${outOfStock} מתוך ${variants.length}`}
                    </td>
                    <td className={styles.wideOnly}>
                      {productCategories.map(({ category }) => category.name).join(", ")}
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Link href={`/admin/products/${id}`} aria-label={`עריכה: ${name}`}>
                          עריכה
                        </Link>
                        <Link className={styles.dangerLink} href={`/admin/products/${id}/delete`} aria-label={`מחיקה: ${name}`}>
                          מחיקה
                        </Link>
                        <Link href={`/products/${slug}`} aria-label={`צפייה בחנות: ${name}`}>
                          צפייה בחנות
                        </Link>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}

/** How many are left of all the Variants together, if each of them has a limit. */
function describeStock(variants: { stock: number | null }[]): string {
  if (variants.some(({ stock }) => stock === null)) return "בלי הגבלה";
  return `${variants.reduce((sum, { stock }) => sum + stock!, 0)} במלאי`;
}
