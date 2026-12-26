import { cookies } from "next/headers";
import { cache } from "react";
import { loadCart } from "./cart";
import { parseLines, serializeLines, type CartLine } from "./lines";

// The Cart lives only in the Customer's browser. It holds Variant ids and quantities, and nothing
// about the Customer, so there is nothing in the database to clean up or Anonymize.
const COOKIE = "kolbo_cart";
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
  store.set(COOKIE, serializeLines(lines), {
    maxAge: MAX_AGE_SECONDS,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
  });
}

/** The current Customer's Cart. The header and the Cart page share one query. */
export const getCart = cache(async () => loadCart(await readCartCookie()));
