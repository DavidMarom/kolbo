import { cookies } from "next/headers";
import { ABANDON_AFTER_SECONDS } from "@/orders/abandon";
import { findPendingOrder } from "./orders";

// Remembers which Order this browser is checking out. The id is random and works like a password:
// it shows the Customer's details, so it is kept out of addresses and links.
const COOKIE = "kolbo_checkout";

export async function getPendingOrder() {
  const id = (await cookies()).get(COOKIE)?.value;
  return id ? findPendingOrder(id) : undefined;
}

/** Call it only for a new Order, so that the cookie ends when the Order is Abandoned. */
export async function rememberPendingOrder(id: string) {
  (await cookies()).set(COOKIE, id, {
    maxAge: ABANDON_AFTER_SECONDS,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
  });
}
