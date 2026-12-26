"use server";

import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { fulfillOrder } from "@/orders/orders";

export async function markFulfilled(id: string) {
  await requireMerchant();
  const fulfilled = await fulfillOrder(id);
  // If the Order isn't Paid any more, its page shows what it is now.
  redirect(`/admin/orders/${id}${fulfilled ? "?fulfilled=1" : ""}`);
}
