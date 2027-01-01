import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { findCoupon } from "@/coupons/coupons";
import styles from "../../../../admin.module.css";
import { removeCoupon } from "../../actions";

export const metadata: Metadata = { title: "מחיקת קופון" };

export default async function DeleteCouponPage({ params }: PageProps<"/admin/coupons/[id]/delete">) {
  await requireMerchant();
  const coupon = await findCoupon((await params).id);
  if (!coupon) notFound();

  return (
    <>
      <h1>מחיקת קופון</h1>
      <p>
        למחוק את הקופון <bdi>{coupon.code}</bdi>? לקוחות לא יוכלו להשתמש בו יותר. הזמנות שכבר שולמו
        לא ישתנו.
      </p>
      <form action={removeCoupon.bind(null, coupon.id)} className={styles.actions}>
        <button className={styles.danger}>מחיקת הקופון</button>
        <Link href="/admin/coupons" className={styles.secondary}>
          ביטול
        </Link>
      </form>
    </>
  );
}
