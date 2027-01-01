"use server";

import { writeCartCookie, writeCouponCookie } from "@/cart/cookie";
import { finishCheckout } from "@/checkout/cookie";

/** Empties the Cart that became a Paid Order, with its Coupon. Does nothing the second time. */
export async function finishCheckoutAction() {
  if (!(await finishCheckout())) return;
  await writeCartCookie([]);
  await writeCouponCookie(null);
}
