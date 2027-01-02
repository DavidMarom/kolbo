import type { Metadata } from "next";
import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { formatPrice } from "@/catalog/price";
import { listShippingMethods } from "@/checkout/shipping-methods";
import styles from "../../admin.module.css";
import { reorderShippingMethod } from "./actions";

export const metadata: Metadata = { title: "משלוחים" };

export default async function AdminShippingPage({ searchParams }: PageProps<"/admin/shipping">) {
  await requireMerchant();
  const [{ added, updated, deleted }, methods] = await Promise.all([
    searchParams,
    listShippingMethods(),
  ]);
  const saved = methods.find(({ id }) => id === (added ?? updated));

  return (
    <>
      <div className={styles.titleRow}>
        <h1>משלוחים</h1>
        <Link href="/admin/shipping/new" className={styles.primary}>
          הוספת שיטת משלוח
        </Link>
      </div>
      {saved && (
        <p role="status" className={styles.notice}>
          שיטת המשלוח &quot;{saved.name}&quot; {added ? "נוספה" : "עודכנה"}.
        </p>
      )}
      {deleted && (
        <p role="status" className={styles.notice}>
          שיטת המשלוח נמחקה.
        </p>
      )}
      {methods.length === 0 ? (
        <p>עדיין אין שיטות משלוח. בלי אחת לפחות, לקוחות לא יכולים להתקדם מהעגלה להזמנה.</p>
      ) : (
        <>
          <p>הלקוחות בוחרים אחת מהן אחרי העגלה, והן מופיעות בסדר הזה.</p>
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">שם</th>
                  <th scope="col">מחיר</th>
                  <th scope="col">חינם מעל</th>
                  <th scope="col">כתובת</th>
                  <th scope="col">סדר</th>
                  <th scope="col">פעולות</th>
                </tr>
              </thead>
              <tbody>
                {methods.map(({ id, name, price, freeAbove, isSelfPickup }, index) => (
                  <tr key={id}>
                    <td>
                      <Link href={`/admin/shipping/${id}`}>{name}</Link>
                    </td>
                    <td>{price === 0 ? "חינם" : formatPrice(price)}</td>
                    <td>{freeAbove === null ? "אין" : formatPrice(freeAbove)}</td>
                    <td>{isSelfPickup ? "איסוף עצמי" : "משלוח לכתובת"}</td>
                    <td>
                      <form className={styles.actions}>
                        <button
                          formAction={reorderShippingMethod.bind(null, id, "up")}
                          className={styles.secondary}
                          aria-label={`הזזה למעלה: ${name}`}
                          disabled={index === 0}
                        >
                          ↑
                        </button>
                        <button
                          formAction={reorderShippingMethod.bind(null, id, "down")}
                          className={styles.secondary}
                          aria-label={`הזזה למטה: ${name}`}
                          disabled={index === methods.length - 1}
                        >
                          ↓
                        </button>
                      </form>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Link href={`/admin/shipping/${id}`} aria-label={`עריכה: ${name}`}>
                          עריכה
                        </Link>
                        <Link className={styles.dangerLink} href={`/admin/shipping/${id}/delete`} aria-label={`מחיקה: ${name}`}>
                          מחיקה
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
