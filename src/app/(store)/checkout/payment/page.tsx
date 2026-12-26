import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { findShortages } from "@/catalog/stock";
import { joinOptions } from "@/catalog/variants";
import { getCheckoutOrder, getPendingOrder } from "@/checkout/cookie";
import styles from "../checkout.module.css";
import { OrderSummary } from "../order-summary";
import { PaymentStep } from "./payment-step";

export const metadata: Metadata = { title: "סיכום ותשלום" };

export default async function PaymentPage({ searchParams }: PageProps<"/checkout/payment">) {
  const order = await getPendingOrder();
  if (!order) {
    // A Paid Order can't be paid again, for example from another tab.
    const status = (await getCheckoutOrder())?.status;
    redirect(status === "paid" || status === "fulfilled" ? "/checkout/complete" : "/checkout");
  }
  // The Stock may have gone down since the summary. The Cart lowers the quantities and says so.
  if ((await findShortages(order.id)).length > 0) redirect("/cart");
  const { failed } = await searchParams;

  const address = [
    order.deliveryStreet,
    order.deliveryDetails,
    order.deliveryCity,
    order.deliveryPostalCode,
  ].filter(Boolean);
  return (
    <main>
      <h1>סיכום ותשלום</h1>
      {failed && (
        <p role="alert" className={styles.error}>
          <strong>התשלום לא עבר.</strong> אפשר לנסות שוב, או לשלם בכרטיס אחר.
        </p>
      )}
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
          <h2 id="payment">תשלום</h2>
          <PaymentStep order={order} />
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
