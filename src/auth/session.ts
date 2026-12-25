import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { endSession, findSessionMerchant } from "./sign-in";

const COOKIE = "kolbo_session";
// The storefront never needs the cookie, so browsers send it only to the Admin Panel.
const PATH = "/admin";

export async function setSessionCookie(session: { token: string; expiresAt: Date }) {
  (await cookies()).set(COOKIE, session.token, {
    path: PATH,
    expires: session.expiresAt,
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.APP_URL?.startsWith("https://") ?? false,
  });
}

export async function signOut() {
  const store = await cookies();
  const token = store.get(COOKIE)?.value;
  if (token) await endSession(token);
  store.delete({ name: COOKIE, path: PATH });
}

export const getMerchant = cache(async () => {
  const token = (await cookies()).get(COOKIE)?.value;
  return token ? findSessionMerchant(token) : undefined;
});

/**
 * Sends anyone who isn't signed in to the sign-in page. Call it in every Admin Panel page and
 * Server Action: a layout doesn't run again on navigation, and actions can be called directly.
 */
export async function requireMerchant() {
  return (await getMerchant()) ?? redirect("/admin/sign-in");
}
