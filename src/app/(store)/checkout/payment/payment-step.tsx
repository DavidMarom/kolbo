import type { PendingOrder } from "@/checkout/orders";
import { startPayment } from "@/payments/payments";
import { getTranzilaConfig, missingTranzilaVariables, openPaymentPage } from "@/payments/tranzila";
import { getStoreUrl } from "@/store-url";
import styles from "../checkout.module.css";
import { PaymentFrame } from "./payment-frame";

/**
 * The Payment Clearing Provider's hosted page, for the Order that getPendingOrder() returns. If
 * payment isn't set up, an error takes its place and the rest of the checkout works as usual.
 */
export async function PaymentStep({ order }: { order: PendingOrder }) {
  const config = getTranzilaConfig();
  if (!config || order.total === 0) {
    if (!config) {
      console.error(`Payment is off. Not set: ${missingTranzilaVariables().join(", ")}.`);
    }
    return (
      <div role="alert" className={styles.error}>
        <p>
          <strong>אי אפשר לשלם באתר כרגע.</strong>
        </p>
        <p>
          {config
            ? "סכום ההזמנה הוא 0, ואי אפשר להעביר אותו לתשלום. "
            : "התשלום בכרטיס אשראי עדיין לא מוגדר בחנות. "}
          ההזמנה לא הושלמה ולא בוצע חיוב. המוצרים נשארים בעגלה.
        </p>
      </div>
    );
  }

  const paymentId = await startPayment(order);
  const { action, fields } = await openPaymentPage(config, {
    paymentId,
    amount: order.total,
    customer: {
      name: order.customerName!,
      email: order.customerEmail!,
      phone: order.customerPhone!,
    },
    storeUrl: await getStoreUrl(),
  });
  // The key opens the page again when the amount or its lock changed.
  return <PaymentFrame key={JSON.stringify(fields)} action={action} fields={fields} />;
}
