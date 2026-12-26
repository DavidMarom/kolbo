import { cookies } from "next/headers";
import { isHttps } from "@/https";
import { ABANDON_AFTER_SECONDS } from "@/orders/abandon";
import { findOrder } from "@/orders/orders";
import { findPendingOrder } from "./orders";

// Remembers which Order this browser is checking out. The id is random and works like a password:
// it shows the Customer's details, so it is kept out of addresses and links.
const COOKIE = "kolbo_checkout";
// The last Order this browser paid for, so that its confirmation page can be opened again.
const PAID_COOKIE = "kolbo_paid_order";

const remember = async (name: string, id: string) =>
  (await cookies()).set(name, id, {
    maxAge: ABANDON_AFTER_SECONDS,
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps(),
  });

export async function getPendingOrder() {
  const id = (await cookies()).get(COOKIE)?.value;
  return id ? findPendingOrder(id) : undefined;
}

/** The Order this browser is checking out, or else the last one it paid for, in any status. */
export async function getCheckoutOrder() {
  const store = await cookies();
  // Not ??, because a cookie that this request deleted reads as an empty string.
  const id = store.get(COOKIE)?.value || store.get(PAID_COOKIE)?.value;
  return id ? findOrder(id) : undefined;
}

/** Call it only for a new Order, so that the cookie ends when the Order is Abandoned. */
export async function rememberPendingOrder(id: string) {
  await remember(COOKIE, id);
}

/**
 * Ends the checkout once its Order is Paid. Returns false if there is nothing to end, so that the
 * Cart is emptied only once and a later Cart is safe. Works only in a Server Action.
 */
export async function finishCheckout(): Promise<boolean> {
  const store = await cookies();
  const id = store.get(COOKIE)?.value;
  const order = id ? await findOrder(id) : undefined;
  if (!order || (order.status !== "paid" && order.status !== "fulfilled")) return false;
  await remember(PAID_COOKIE, order.id);
  store.delete(COOKIE);
  return true;
}
