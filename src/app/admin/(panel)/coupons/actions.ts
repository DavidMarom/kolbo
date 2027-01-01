"use server";

import { notFound, redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import {
  parseCoupon,
  readCouponForm,
  type CouponFormErrors,
  type CouponFormValues,
} from "@/coupons/coupon-input";
import { createCoupon, deleteCoupon, updateCoupon } from "@/coupons/coupons";

export type CouponFormState = { values: CouponFormValues; errors: CouponFormErrors };

/** Changes the Coupon with this id, or adds one if the id is null. */
export async function saveCoupon(
  id: string | null,
  _previous: CouponFormState | null,
  formData: FormData,
): Promise<CouponFormState> {
  await requireMerchant();
  const values = readCouponForm(formData);
  const { input, errors } = parseCoupon(values);
  if (errors) return { values, errors };
  const codeTaken = { values, errors: { code: "כבר יש קופון עם הקוד הזה." } };

  if (id === null) {
    const coupon = await createCoupon(input);
    if (!coupon) return codeTaken;
    redirect(`/admin/coupons?added=${coupon.id}`);
  }
  const result = await updateCoupon(id, input);
  if (result === "not_found") notFound();
  if (result === "code_taken") return codeTaken;
  redirect(`/admin/coupons?updated=${id}`);
}

export async function removeCoupon(id: string) {
  await requireMerchant();
  await deleteCoupon(id);
  redirect("/admin/coupons?deleted=1");
}
