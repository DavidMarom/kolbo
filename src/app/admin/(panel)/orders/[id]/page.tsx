import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Fragment } from "react";
import { requireMerchant } from "@/auth/session";
import { formatPrice } from "@/catalog/price";
import { joinOptions } from "@/catalog/variants";
import { abandonedAt } from "@/orders/abandon";
import { orderLineTotal } from "@/orders/line-total";
import { findOrder } from "@/orders/orders";
import { getOrderPayments } from "@/payments/payments";
import styles from "../../../admin.module.css";
import { describeStatus, formatDateTime } from "../labels";

export const metadata: Metadata = { title: "פרטי הזמנה" };

export default async function AdminOrderPage({
  params,
  searchParams,
}: PageProps<"/admin/orders/[id]">) {
  await requireMerchant();
  const [order, { fulfilled }] = await Promise.all([
    params.then(({ id }) => findOrder(id)),
    searchParams,
  ]);
  if (!order) notFound();
  const { paying, extra, unverified } = await getOrderPayments(order);

  const address = [
    order.deliveryStreet,
    order.deliveryDetails,
    order.deliveryCity,
    order.deliveryPostalCode,
  ].filter(Boolean);
  const dates = [
    ["נוצרה", order.createdAt],
    ["שולמה", order.paidAt],
    ["נמסרה או נשלחה", order.fulfilledAt],
    ["בוטלה", order.cancelledAt],
  ] as const;

  return (
    <>
      <p>
        <Link href="/admin/orders">חזרה להזמנות</Link>
      </p>
      <div className={styles.titleRow}>
        <h1>
          הזמנה <bdi dir="ltr">#{order.orderNumber}</bdi>
        </h1>
        {order.status === "paid" && (
          <Link href={`/admin/orders/${order.id}/fulfill`} className={styles.primary}>
            סימון שנמסרה או נשלחה
          </Link>
        )}
      </div>
      {fulfilled && order.status === "fulfilled" && (
        <p role="status" className={styles.notice}>
          ההזמנה סומנה כנמסרה או נשלחה.
        </p>
      )}
      {order.status === "pending_payment" && (
        <p className={styles.warning}>
          <strong>ההזמנה עוד לא שולמה, ואין לשלוח אותה.</strong> אם לא תשולם עד{" "}
          {formatDateTime(abandonedAt(order.createdAt))}, היא תתבטל לבד.
        </p>
      )}
      {order.cancellationReason === "abandoned" && (
        <p className={styles.warning}>
          ההזמנה בוטלה כי לא שולמה בתוך 24 שעות.
          {extra.length === 0 && unverified.length === 0 && " הלקוח לא חויב, ואין מה להחזיר."}
        </p>
      )}
      {extra.map(({ id, amount, providerIndex }) => (
        <p key={id} role="alert" className={styles.warning}>
          <strong>הלקוח חויב ב-{formatPrice(amount)}, והחיוב לא משלם על ההזמנה הזאת.</strong> זה
          קורה למשל כשמשלמים פעמיים, או אחרי שההזמנה השתנתה או בוטלה. כדאי לבדוק ולהחזיר את הכסף דרך
          האתר של טרנזילה. מספר העסקה: <bdi dir="ltr">{providerIndex}</bdi>.
        </p>
      ))}
      {unverified.map((index) => (
        <p key={index} role="alert" className={styles.warning}>
          <strong>התקבלה הודעה על תשלום שלא הצלחנו לאמת מול טרנזילה.</strong> ייתכן שהלקוח חויב.
          לפני ששולחים משהו, כדאי לחפש באתר של טרנזילה את עסקה מספר <bdi dir="ltr">{index}</bdi>.
        </p>
      ))}

      <div className={styles.orderDetails}>
        <section className={styles.panel} aria-labelledby="order">
          <h2 id="order">ההזמנה</h2>
          <dl className={styles.details}>
            <dt>מצב</dt>
            <dd>
              <span className={styles.status} data-status={order.status}>
                {describeStatus(order)}
              </span>
            </dd>
            {dates.map(
              ([label, date]) =>
                date && (
                  <Fragment key={label}>
                    <dt>{label}</dt>
                    <dd>{formatDateTime(date)}</dd>
                  </Fragment>
                ),
            )}
            {paying && (
              <>
                <dt>תשלום</dt>
                <dd>
                  {formatPrice(paying.amount)} בטרנזילה
                  {paying.cardLast4 && `, כרטיס שמסתיים ב-${paying.cardLast4}`}. מספר עסקה{" "}
                  <bdi dir="ltr">{paying.providerIndex}</bdi>
                </dd>
              </>
            )}
            {order.paidAt && order.total === 0 && (
              <>
                <dt>תשלום</dt>
                <dd>לא היה מה לשלם, כי הקופון כיסה את כל ההזמנה.</dd>
              </>
            )}
            <dt>משלוח</dt>
            <dd>{order.shippingMethodName}</dd>
          </dl>
        </section>

        <section className={styles.panel} aria-labelledby="customer">
          <h2 id="customer">הלקוח</h2>
          {order.anonymizedAt ? (
            <p>פרטי הלקוח נמחקו לבקשתו.</p>
          ) : (
            <dl className={styles.details}>
              <dt>שם</dt>
              <dd>{order.customerName}</dd>
              <dt>טלפון</dt>
              <dd>
                <a href={`tel:${order.customerPhone}`}>
                  <bdi dir="ltr">{order.customerPhone}</bdi>
                </a>
              </dd>
              <dt>מייל</dt>
              <dd>
                <a href={`mailto:${order.customerEmail}`}>
                  <bdi dir="ltr">{order.customerEmail}</bdi>
                </a>
              </dd>
              {address.length > 0 && (
                <>
                  <dt>כתובת</dt>
                  <dd>{address.join(", ")}</dd>
                </>
              )}
              {order.customerTaxId && (
                <>
                  <dt>ת.ז. או ח.פ.</dt>
                  <dd>{order.customerTaxId}</dd>
                </>
              )}
              {order.note && (
                <>
                  <dt>הערה</dt>
                  <dd className={styles.note}>{order.note}</dd>
                </>
              )}
            </dl>
          )}
        </section>
      </div>

      <h2>מה בהזמנה</h2>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">מוצר</th>
              <th scope="col">מחיר ליחידה</th>
              <th scope="col">כמות</th>
              <th scope="col">סה״כ</th>
            </tr>
          </thead>
          <tbody>
            {order.lines.map(
              ({ id, productName, options, unitPrice, quantity, discount, missingQuantity }) => (
                <tr key={id}>
                  <td>
                    {productName}
                    {options.length > 0 && (
                      <div className={styles.hint}>{joinOptions(options)}</div>
                    )}
                  </td>
                  <td>{formatPrice(unitPrice)}</td>
                  <td>
                    {quantity}
                    {missingQuantity > 0 && (
                      <div className={styles.fieldError}>חסרות במלאי: {missingQuantity}</div>
                    )}
                  </td>
                  <td>
                    {formatPrice(orderLineTotal({ unitPrice, quantity, discount }))}
                    {discount > 0 && (
                      <div className={styles.hint}>
                        אחרי הנחה על מוצר נלווה: {formatPrice(discount)}
                      </div>
                    )}
                  </td>
                </tr>
              ),
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row" colSpan={3}>
                מוצרים
              </th>
              <td>{formatPrice(order.linesTotal)}</td>
            </tr>
            {order.couponCode !== null && (
              <tr>
                <th scope="row" colSpan={3}>
                  קופון <bdi>{order.couponCode}</bdi>
                </th>
                <td>{formatPrice(-order.couponDiscount)}</td>
              </tr>
            )}
            <tr>
              <th scope="row" colSpan={3}>
                {order.shippingMethodName}
              </th>
              <td>{order.shippingPrice === 0 ? "חינם" : formatPrice(order.shippingPrice)}</td>
            </tr>
            <tr className={styles.grandTotal}>
              <th scope="row" colSpan={3}>
                סה״כ
              </th>
              <td>{formatPrice(order.total)}</td>
            </tr>
          </tfoot>
        </table>
      </div>
    </>
  );
}
