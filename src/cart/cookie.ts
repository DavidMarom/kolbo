import { cookies } from "next/headers";
import { cache } from "react";
import { applyCoupon } from "@/coupons/coupons";
import { isHttps } from "@/https";
import { loadCart } from "./cart";
import { parseLines, serializeLines, type CartLine } from "./lines";

// The Cart lives only in the Customer's browser. It holds Variant ids and quantities, and nothing
// about the Customer, so there is nothing in the database to clean up or Anonymize.
const COOKIE = "kolbo_cart";
// Only the code. Whether it can be used, and for how much, is checked each time.
const COUPON_COOKIE = "kolbo_coupon";
const MAX_AGE_SECONDS = 30 * 24 * 60 * 60;

export async function readCartCookie(): Promise<CartLine[]> {
  return parseLines((await cookies()).get(COOKIE)?.value ?? "");
}

/** Keeps the Cart for 30 days from its last change. Works only in a Server Action. */
export async function writeCartCookie(lines: CartLine[]) {
  const store = await cookies();
  if (lines.length === 0) {
    store.delete(COOKIE);
    return;
  }
  store.set(COOKIE, serializeLines(lines), cookieOptions());
}

/** Remembers the code of a Coupon, or forgets it. Works only in a Server Action. */
export async function writeCouponCookie(code: string | null) {
  const store = await cookies();
  if (code === null) store.delete(COUPON_COOKIE);
  else store.set(COUPON_COOKIE, code, cookieOptions());
}

const cookieOptions = () =>
  ({
    maxAge: MAX_AGE_SECONDS,
    httpOnly: true,
    sameSite: "lax",
    secure: isHttps(),
  }) as const;

/** The current Customer's Cart with its Coupon. The header and the Cart page share one query. */
export const getCart = cache(async () => {
  const cart = await loadCart(await readCartCookie());
  const code = (await cookies()).get(COUPON_COOKIE)?.value;
  const coupon = code ? await applyCoupon(code, cart.total) : null;
  return {
    ...cart,
    coupon,
    /** What the Variants cost after every discount, before shipping. */
    totalAfterCoupon: cart.total - (coupon?.discount ?? 0),
  };
});
