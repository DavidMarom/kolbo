import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { joinOptions } from "@/catalog/variants";
import { getPendingOrder } from "@/checkout/cookie";
import styles from "../checkout.module.css";
import { OrderSummary } from "../order-summary";
import { PaymentStep } from "./payment-step";

export const metadata: Metadata = { title: "סיכום ותשלום" };

export default async function PaymentPage() {
  const order = await getPendingOrder();
  if (!order) redirect("/checkout");

  const address = [
    order.deliveryStreet,
    order.deliveryDetails,
    order.deliveryCity,
    order.deliveryPostalCode,
  ].filter(Boolean);
  return (
    <main>
      <h1>סיכום ותשלום</h1>
      <PaymentStep />
      <div className={styles.layout}>
        <section className={styles.fields} aria-labelledby="details">
          <h2 id="details">הפרטים שלך</h2>
          <dl className={styles.details}>
            <dt>שם</dt>
            <dd>{order.customerName}</dd>
            <dt>טלפון</dt>
            <dd>
              <bdi dir="ltr">{order.customerPhone}</bdi>
            </dd>
            <dt>מייל</dt>
            <dd>
              <bdi dir="ltr">{order.customerEmail}</bdi>
            </dd>
            <dt>קבלת ההזמנה</dt>
            <dd>{order.shippingMethodName}</dd>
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
          <p>
            <Link href="/checkout">שינוי הפרטים או המשלוח</Link>
          </p>
        </section>
        <section className={styles.summary} aria-labelledby="summary">
          <h2 id="summary">מה בהזמנה</h2>
          <OrderSummary
            lines={order.lines.map(({ id, productName, options, quantity, unitPrice }) => ({
              id,
              productName,
              variantName: joinOptions(options),
              quantity,
              lineTotal: unitPrice * quantity,
            }))}
            linesTotal={order.linesTotal}
            shipping={{ name: order.shippingMethodName, price: order.shippingPrice }}
          />
        </section>
      </div>
    </main>
  );
}
