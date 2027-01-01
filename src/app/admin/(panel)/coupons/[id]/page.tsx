import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { priceToInput } from "@/catalog/price";
import { findCoupon } from "@/coupons/coupons";
import styles from "../../../admin.module.css";
import { saveCoupon } from "../actions";
import { CouponForm } from "../coupon-form";

export const metadata: Metadata = { title: "עריכת קופון" };

export default async function EditCouponPage({ params }: PageProps<"/admin/coupons/[id]">) {
  await requireMerchant();
  const coupon = await findCoupon((await params).id);
  if (!coupon) notFound();
  const { id, code, discountPercent, discountAmount, lastDay, maxUses } = coupon;

  return (
    <>
      <div className={styles.titleRow}>
        <h1>עריכת קופון</h1>
        <Link href={`/admin/coupons/${id}/delete`} className={styles.danger}>
          מחיקת הקופון
        </Link>
      </div>
      <CouponForm
        action={saveCoupon.bind(null, id)}
        initialValues={{
          code,
          kind: discountPercent !== null ? "percent" : "amount",
          discount:
            discountPercent !== null ? String(discountPercent) : priceToInput(discountAmount ?? 0),
          lastDay: lastDay ?? "",
          maxUses: maxUses === null ? "" : String(maxUses),
        }}
      />
    </>
  );
}
