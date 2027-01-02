import type { Metadata } from "next";
import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { formatPrice } from "@/catalog/price";
import { orderStatuses } from "@/db/schema";
import { listOrders, ORDERS_PER_PAGE } from "@/orders/orders";
import { findTranzilaConnection } from "@/payments/settings";
import styles from "../../admin.module.css";
import { describeStatus, formatDateTime, statusLabels } from "./labels";

export const metadata: Metadata = { title: "הזמנות" };

export default async function AdminOrdersPage({ searchParams }: PageProps<"/admin/orders">) {
  await requireMerchant();
  const query = await searchParams;
  const status = orderStatuses.find((value) => value === query.status);
  // At most six digits, so that a made-up address can't ask Postgres for an impossible offset.
  const page = /^[1-9]\d{0,5}$/.test(String(query.page)) ? Number(query.page) : 1;
  const { orders, counts } = await listOrders(status, page);

  const all = Object.values(counts).reduce((sum, count) => sum + count, 0);
  const pages = Math.max(1, Math.ceil((status ? counts[status] : all) / ORDERS_PER_PAGE));
  const href = (toStatus: typeof status, toPage = 1) => {
    const params = new URLSearchParams();
    if (toStatus) params.set("status", toStatus);
    if (toPage > 1) params.set("page", String(toPage));
    return `/admin/orders${params.size > 0 ? `?${params}` : ""}`;
  };

  const canPay = !!(await findTranzilaConnection());

  return (
    <>
      <h1>הזמנות</h1>
      {!canPay && (
        <p className={styles.warning}>
          <strong>לקוחות עוד לא יכולים לשלם באתר.</strong> כדי להפעיל את התשלום, צריך{" "}
          <Link href="/admin/payment">למלא את הפרטים של טרנזילה</Link>.
        </p>
      )}
      {all === 0 ? (
        <p>עדיין אין הזמנות. הזמנה מופיעה כאן כשלקוח ממלא פרטים וממשיך לתשלום.</p>
      ) : (
        <>
          <nav aria-label="סינון לפי מצב" className={styles.filters}>
            {[undefined, ...orderStatuses].map((value) => (
              <Link
                key={value ?? "all"}
                href={href(value)}
                aria-current={value === status ? "page" : undefined}
              >
                {value ? `${statusLabels[value]} (${counts[value]})` : `הכול (${all})`}
              </Link>
            ))}
          </nav>
          {orders.length === 0 ? (
            <p>אין כאן הזמנות.</p>
          ) : (
            <div className={styles.scroll}>
              <table className={styles.table}>
                <thead>
                  <tr>
                    <th scope="col">מספר</th>
                    <th scope="col" className={styles.wideOnly}>תאריך</th>
                    <th scope="col">לקוח</th>
                    <th scope="col" className={styles.wideOnly}>משלוח</th>
                    <th scope="col">סה״כ</th>
                    <th scope="col">מצב</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        <Link
                          href={`/admin/orders/${order.id}`}
                          aria-label={`הזמנה ${order.orderNumber}`}
                        >
                          <bdi dir="ltr">#{order.orderNumber}</bdi>
                        </Link>
                      </td>
                      <td className={styles.wideOnly}>{formatDateTime(order.createdAt)}</td>
                      <td>
                        {order.customerName ?? "הפרטים נמחקו"}
                        <div className={`${styles.hint} ${styles.phoneOnly}`}>
                          {formatDateTime(order.createdAt)}
                        </div>
                      </td>
                      <td className={styles.wideOnly}>{order.shippingMethodName}</td>
                      <td>{formatPrice(order.total)}</td>
                      <td>
                        <span className={styles.status} data-status={order.status}>
                          {describeStatus(order)}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          {pages > 1 && (
            <nav aria-label="עמודים" className={styles.pages}>
              {page > 1 && <Link href={href(status, Math.min(page - 1, pages))}>חדשות יותר</Link>}
              <span>
                עמוד {page} מתוך {pages}
              </span>
              {page < pages && <Link href={href(status, page + 1)}>ישנות יותר</Link>}
            </nav>
          )}
        </>
      )}
    </>
  );
}
