import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { findTranzilaConnection } from "@/payments/settings";
import { readTranzilaEnv } from "@/payments/tranzila";
import styles from "../../../admin.module.css";
import { removePaymentSettings } from "../actions";

export const metadata: Metadata = { title: "מחיקת פרטי התשלום" };

export default async function DeletePaymentSettingsPage() {
  await requireMerchant();
  if ((await findTranzilaConnection())?.source !== "admin") redirect("/admin/payment");

  return (
    <>
      <h1>מחיקת פרטי התשלום</h1>
      <p>
        למחוק את הפרטים של טרנזילה שנשמרו כאן?{" "}
        {readTranzilaEnv()
          ? "החנות תחזור להשתמש בפרטים שהוגדרו בשרת."
          : "לקוחות לא יוכלו לשלם באתר עד שיישמרו פרטים חדשים."}
      </p>
      <form action={removePaymentSettings} className={styles.actions}>
        <button className={styles.danger}>מחיקת הפרטים</button>
        <Link href="/admin/payment" className={styles.secondary}>
          ביטול
        </Link>
      </form>
    </>
  );
}
