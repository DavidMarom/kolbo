import Image from "next/image";
import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { imageUrl } from "@/catalog/images";
import { formatPrice } from "@/catalog/price";
import { listProducts } from "@/catalog/products";
import styles from "../../admin.module.css";

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireMerchant();
  const [{ added, updated, deleted }, products] = await Promise.all([
    searchParams,
    listProducts(),
  ]);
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
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">תמונה</th>
              <th scope="col">שם</th>
              <th scope="col">מחיר</th>
              <th scope="col">מצב</th>
              <th scope="col">פעולות</th>
            </tr>
          </thead>
          <tbody>
            {products.map(({ id, name, slug, variants: [variant] }) => (
              <tr key={id}>
                <td>
                  <div className={styles.thumbnail}>
                    {variant?.imageId && (
                      <Image src={imageUrl(variant.imageId)} alt="" fill unoptimized />
                    )}
                  </div>
                </td>
                <td>
                  <Link href={`/admin/products/${id}`}>{name}</Link>
                </td>
                <td>{variant && formatPrice(variant.price)}</td>
                <td>{variant?.outOfStock ? "אזל מהמלאי" : "זמין"}</td>
                <td>
                  <div className={styles.actions}>
                    <Link href={`/admin/products/${id}`} aria-label={`עריכה: ${name}`}>
                      עריכה
                    </Link>
                    <Link href={`/admin/products/${id}/delete`} aria-label={`מחיקה: ${name}`}>
                      מחיקה
                    </Link>
                    <Link href={`/products/${slug}`} aria-label={`צפייה בחנות: ${name}`}>
                      צפייה בחנות
                    </Link>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
