import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { joinOptions } from "@/catalog/variants";
import { getCheckoutOrder } from "@/checkout/cookie";
import styles from "../checkout.module.css";
import { OrderSummary } from "../order-summary";
import { FinishCheckout } from "./finish-checkout";
import { WaitForPayment } from "./wait-for-payment";

export const metadata: Metadata = { title: "ההזמנה שלך" };

/** Shows what the server knows about the Order. Coming here doesn't mean that it was paid. */
export default async function CompletePage() {
  const order = await getCheckoutOrder();
  if (!order) redirect("/cart");

  const number = <bdi dir="ltr">#{order.orderNumber}</bdi>;
  if (order.status === "pending_payment") {
    return (
      <main>
        <h1>מאשרים את התשלום</h1>
        <WaitForPayment orderNumber={order.orderNumber} />
      </main>
    );
  }
  if (order.status === "cancelled") {
    return (
      <main>
        <h1>ההזמנה בוטלה</h1>
        <p>הזמנה {number} בוטלה. אם חויבת עליה, כדאי לפנות לחנות עם מספר ההזמנה.</p>
        <p>
          <Link href="/cart">חזרה לעגלה</Link>
        </p>
      </main>
    );
  }
  return (
    <main>
      <FinishCheckout />
      <h1>תודה, ההזמנה התקבלה</h1>
      <p role="status" className={styles.notice}>
        <strong>התשלום עבר.</strong> מספר ההזמנה שלך הוא {number}. כדאי לשמור אותו.
      </p>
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
      <p>
        <Link href="/">חזרה לחנות</Link>
      </p>
    </main>
  );
}
