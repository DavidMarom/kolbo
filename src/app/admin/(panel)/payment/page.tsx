import type { Metadata } from "next";
import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { findTranzilaConnection } from "@/payments/settings";
import styles from "../../admin.module.css";
import { PaymentForm } from "./payment-form";

export const metadata: Metadata = { title: "תשלום" };

export default async function PaymentSettingsPage({ searchParams }: PageProps<"/admin/payment">) {
  await requireMerchant();
  const [{ saved, deleted }, connection] = await Promise.all([
    searchParams,
    findTranzilaConnection(),
  ]);
  const isSaved = connection?.source === "admin";
  // The secret stays on the server.
  const initialValues = { terminal: connection?.terminal ?? "", appKey: connection?.appKey ?? "" };

  return (
    <>
      <div className={styles.titleRow}>
        <h1>תשלום</h1>
      </div>
      <div className={styles.wideForm}>
        {saved && isSaved && (
          <p role="status" className={styles.notice}>
            הפרטים נשמרו, ומעכשיו החנות משתמשת בהם.
          </p>
        )}
        {deleted && !isSaved && (
          <p role="status" className={styles.notice}>
            הפרטים נמחקו.
          </p>
        )}
        {!connection && (
          <p className={styles.warning}>
            <strong>לקוחות עוד לא יכולים לשלם באתר.</strong> התשלום ייפתח כשיישמרו כאן כל שלושת
            הפרטים.
          </p>
        )}
        <p>
          לקוחות משלמים בכרטיס אשראי בעמוד המאובטח של טרנזילה, והכסף נכנס דרך המסוף שמוגדר כאן. אחרי
          שינוי כדאי לקנות בחנות משהו קטן ולבדוק שההזמנה מופיעה כשולמה.
        </p>
        {connection?.source === "env" && (
          <p>
            כרגע החנות משתמשת בפרטים שהוגדרו בשרת. אם שומרים כאן פרטים, הם יחליפו אותם. לשם כך צריך
            למלא גם את המפתח הסודי.
          </p>
        )}
        {/* The key starts the form over after a save, so that it shows what was saved. */}
        <PaymentForm
          key={JSON.stringify([initialValues, isSaved])}
          initialValues={initialValues}
          hasSecret={isSaved}
        />
        {isSaved && (
          <p>
            <Link href="/admin/payment/delete">מחיקת הפרטים השמורים</Link>
          </p>
        )}
      </div>
    </>
  );
}
