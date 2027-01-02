import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { listMerchants } from "@/auth/merchants";
import { requireMerchant } from "@/auth/session";
import styles from "../../../../admin.module.css";
import { removeMerchant } from "../../actions";

export const metadata: Metadata = { title: "מחיקת מנהל" };

export default async function DeleteMerchantPage({
  params,
}: PageProps<"/admin/merchants/[id]/delete">) {
  const me = await requireMerchant();
  const { id } = await params;
  const merchant = (await listMerchants()).find((other) => other.id === id);
  if (!merchant || merchant.isFromEnv || merchant.id === me.id) notFound();

  return (
    <>
      <h1>מחיקת מנהל</h1>
      <p>
        למחוק את <bdi>{merchant.email}</bdi>? הגישה לניהול החנות תיחסם מיד, בכל המכשירים. המוצרים,
        ההזמנות וההגדרות לא ישתנו.
      </p>
      <form action={removeMerchant.bind(null, merchant.id)} className={styles.actions}>
        <button className={styles.danger}>מחיקת המנהל</button>
        <Link href="/admin/merchants" className={styles.secondary}>
          ביטול
        </Link>
      </form>
    </>
  );
}
