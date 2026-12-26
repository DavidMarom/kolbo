"use server";

import { writeCartCookie } from "@/cart/cookie";
import { finishCheckout } from "@/checkout/cookie";

/** Empties the Cart that became a Paid Order. Does nothing the second time. */
export async function finishCheckoutAction() {
  if (await finishCheckout()) await writeCartCookie([]);
}
