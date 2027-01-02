import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { requireMerchant } from "@/auth/session";
import { listLowStock } from "@/catalog/low-stock";
import { formatPrice } from "@/catalog/price";
import { getSales, listOrdersToFulfill } from "@/orders/sales";
import styles from "../admin.module.css";
import { formatDateTime } from "./orders/labels";
import { UpdateNotice } from "./update/update-notice";

export const metadata: Metadata = { title: "מה קורה היום" };

const ROWS = 10;

/** The first screen of the Admin Panel: the sales, and what needs the Merchant's attention. */
export default async function TodayPage() {
  await requireMerchant();
  const [sales, toFulfill, lowStock] = await Promise.all([
    getSales(),
    listOrdersToFulfill(ROWS),
    listLowStock(ROWS),
  ]);
  const lowStockTotal = lowStock.low + lowStock.outOfStock;

  return (
    <>
      <div className={styles.titleRow}>
        <h1>מה קורה היום</h1>
        <Link href="/admin/products/new" className={styles.primary}>
          הוספת מוצר
        </Link>
      </div>
      <Suspense>
        <UpdateNotice />
      </Suspense>

      <section aria-labelledby="sales">
        <h2 id="sales">מכירות</h2>
        <dl className={styles.tiles}>
          <Sales label="היום" {...sales.today} />
          <Sales label="השבוע" {...sales.week} />
          <Sales label="החודש" {...sales.month} />
        </dl>
        <p className={styles.hint}>הזמנות ששולמו, כולל דמי המשלוח. השבוע מתחיל ביום ראשון.</p>
      </section>

      <section aria-labelledby="to-fulfill">
        <h2 id="to-fulfill">
          מחכות למשלוח או לאיסוף{toFulfill.total > 0 && ` (${toFulfill.total})`}
        </h2>
        {toFulfill.total === 0 ? (
          <p>אין הזמנות שמחכות. הזמנה מופיעה כאן כשהלקוח משלם.</p>
        ) : (
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">מספר</th>
                  <th scope="col" className={styles.wideOnly}>שולמה</th>
                  <th scope="col">לקוח</th>
                  <th scope="col" className={styles.wideOnly}>משלוח</th>
                  <th scope="col">סה״כ</th>
                </tr>
              </thead>
              <tbody>
                {toFulfill.orders.map((order) => (
                  <tr key={order.id}>
                    <td>
                      <Link
                        href={`/admin/orders/${order.id}`}
                        aria-label={`הזמנה ${order.orderNumber}`}
                      >
                        <bdi dir="ltr">#{order.orderNumber}</bdi>
                      </Link>
                    </td>
                    <td className={styles.wideOnly}>{formatDateTime(order.paidAt!)}</td>
                    <td>
                      {order.customerName ?? "הפרטים נמחקו"}
                      <div className={`${styles.hint} ${styles.phoneOnly}`}>
                        {formatDateTime(order.paidAt!)}
                      </div>
                    </td>
                    <td className={styles.wideOnly}>{order.shippingMethodName}</td>
                    <td>{formatPrice(order.total)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {toFulfill.total > ROWS && (
          <p>
            אלה {ROWS} ההזמנות שמחכות הכי הרבה זמן.{" "}
            <Link href="/admin/orders?status=paid">לכל ההזמנות שמחכות</Link>
          </p>
        )}
      </section>

      <section aria-labelledby="low-stock">
        <h2 id="low-stock">מלאי שעומד להיגמר{lowStockTotal > 0 && ` (${lowStockTotal})`}</h2>
        {lowStockTotal === 0 ? (
          <p>שום מוצר לא עומד להיגמר. מוצר בלי כמות במלאי לא מופיע כאן.</p>
        ) : (
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">מוצר</th>
                  <th scope="col">מלאי</th>
                </tr>
              </thead>
              <tbody>
                {lowStock.variants.map(({ id, productId, productName, name, stock }) => (
                  <tr key={id}>
                    <td>
                      <Link href={`/admin/products/${productId}`}>{productName}</Link>
                      {name && <div className={styles.hint}>{name}</div>}
                    </td>
                    <td>
                      <span className={styles.status} data-stock={stock === 0 ? "out" : "low"}>
                        {stock === 0 ? "אזל מהמלאי" : stock === 1 ? "נשאר 1" : `נשארו ${stock}`}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {lowStockTotal > ROWS && (
          <p>
            מוצגים {ROWS} מתוך {lowStockTotal}: {lowStock.low} עומדים להיגמר ו־{lowStock.outOfStock}{" "}
            כבר אזלו. <Link href="/admin/products">לכל המוצרים</Link>
          </p>
        )}
      </section>
    </>
  );
}

function Sales({ label, count, total }: { label: string; count: number; total: number }) {
  return (
    <div className={styles.tile}>
      <dt>{label}</dt>
      <dd>
        <strong>{formatPrice(total)}</strong>
        <span>{count === 0 ? "אין הזמנות" : count === 1 ? "הזמנה אחת" : `${count} הזמנות`}</span>
      </dd>
    </div>
  );
}
