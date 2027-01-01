"use server";

import { redirect } from "next/navigation";
import { findShortages } from "@/catalog/stock";
import { getPendingOrder } from "@/checkout/cookie";
import { completeFreeOrder } from "@/payments/payments";

/** Ends the checkout of an Order that its Coupon covers. The Cart says why if it can't. */
export async function completeFreeOrderAction() {
  const order = await getPendingOrder();
  if (!order) redirect("/checkout/payment"); // Goes on to where its status leads.
  const isAvailable = (await findShortages(order.id)).length === 0;
  redirect(isAvailable && (await completeFreeOrder(order.id)) ? "/checkout/complete" : "/cart");
}
