import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { saveCoupon } from "../actions";
import { CouponForm } from "../coupon-form";

export const metadata: Metadata = { title: "הוספת קופון" };

export default async function NewCouponPage() {
  await requireMerchant();
  return (
    <>
      <h1>הוספת קופון</h1>
      <CouponForm action={saveCoupon.bind(null, null)} />
    </>
  );
}
