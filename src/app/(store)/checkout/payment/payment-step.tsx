import styles from "../checkout.module.css";

/**
 * Where the Payment Clearing Provider's hosted page goes, for the Order that getPendingOrder()
 * returns. Until it's connected, this says plainly that nothing was bought. Only the provider's
 * server-to-server notification may mark an Order Paid, and the Cart is emptied only then.
 */
export function PaymentStep() {
  return (
    <p className={styles.notice}>
      <strong>ההזמנה עדיין לא הושלמה ולא בוצע חיוב.</strong> התשלום באתר עוד לא פעיל, ולכן אי אפשר
      לסיים כרגע את הקנייה. המוצרים נשארים בעגלה.
    </p>
  );
}
