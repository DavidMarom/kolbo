import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { findShippingMethod } from "@/checkout/shipping-methods";
import styles from "../../../../admin.module.css";
import { removeShippingMethod } from "../../actions";

export const metadata: Metadata = { title: "מחיקת שיטת משלוח" };

export default async function DeleteShippingMethodPage({
  params,
}: PageProps<"/admin/shipping/[id]/delete">) {
  await requireMerchant();
  const method = await findShippingMethod((await params).id);
  if (!method) notFound();

  return (
    <>
      <h1>מחיקת שיטת משלוח</h1>
      <p>
        למחוק את &quot;{method.name}&quot;? לקוחות לא יוכלו לבחור בה יותר. הזמנות קיימות לא ישתנו.
      </p>
      <form action={removeShippingMethod.bind(null, method.id)} className={styles.actions}>
        <button className={styles.danger}>מחיקת שיטת המשלוח</button>
        <Link href="/admin/shipping" className={styles.secondary}>
          ביטול
        </Link>
      </form>
    </>
  );
}
