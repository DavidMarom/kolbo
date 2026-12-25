import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { formatPrice } from "@/catalog/price";
import { listProducts } from "@/catalog/products";
import styles from "../../admin.module.css";

export default async function AdminProductsPage({ searchParams }: PageProps<"/admin/products">) {
  await requireMerchant();
  const [{ added }, products] = await Promise.all([searchParams, listProducts()]);
  const addedProduct = products.find((product) => product.id === added);

  return (
    <>
      <div className={styles.titleRow}>
        <h1>מוצרים</h1>
        <Link href="/admin/products/new" className={styles.primary}>
          הוספת מוצר
        </Link>
      </div>
      {addedProduct && (
        <p role="status" className={styles.notice}>
          המוצר &quot;{addedProduct.name}&quot; נוסף ומופיע בחנות.{" "}
          <Link href={`/products/${addedProduct.slug}`}>לצפייה בחנות</Link>
        </p>
      )}
      {products.length === 0 ? (
        <p>עדיין אין מוצרים בחנות.</p>
      ) : (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">שם</th>
              <th scope="col">מחיר</th>
              <th scope="col">מצב</th>
            </tr>
          </thead>
          <tbody>
            {products.map(({ id, name, slug, variants: [variant] }) => (
              <tr key={id}>
                <td>
                  <Link href={`/products/${slug}`}>{name}</Link>
                </td>
                <td>{variant && formatPrice(variant.price)}</td>
                <td>{variant?.outOfStock ? "אזל מהמלאי" : "זמין"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
