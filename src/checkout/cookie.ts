import { cookies } from "next/headers";
import { findPendingOrder } from "./orders";

// Remembers which Order this browser is checking out. The id is random and works like a password:
// it shows the Customer's details, so it is kept out of addresses and links.
const COOKIE = "kolbo_checkout";
/** An Order that isn't paid within 24 hours is Abandoned. */
const MAX_AGE_SECONDS = 24 * 60 * 60;

export async function getPendingOrder() {
  const id = (await cookies()).get(COOKIE)?.value;
  return id ? findPendingOrder(id) : undefined;
}

/** Call it only for a new Order, so that the cookie ends 24 hours after the Order was made. */
export async function rememberPendingOrder(id: string) {
  (await cookies()).set(COOKIE, id, {
    maxAge: MAX_AGE_SECONDS,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
  });
}
