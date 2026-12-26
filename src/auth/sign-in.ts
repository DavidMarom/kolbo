import { and, eq, gt, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { merchants, sessions } from "@/db/schema";
import { createToken, hashToken } from "./tokens";

const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/**
 * Opens a session for the first Merchant, whose address is ADMIN_EMAIL. Returns undefined for any
 * other address. Nothing proves that the address belongs to whoever typed it, so anyone who knows
 * it can sign in.
 */
export async function signIn(typedEmail: string) {
  const email = normalizeEmail(process.env.ADMIN_EMAIL ?? "");
  if (!email || normalizeEmail(typedEmail) !== email) return undefined;

  return getDb().transaction(async (tx) => {
    await tx.insert(merchants).values({ email }).onConflictDoNothing();
    const [merchant] = await tx.select().from(merchants).where(eq(merchants.email, email));

    await tx.delete(sessions).where(lte(sessions.expiresAt, new Date()));
    const { token, tokenHash } = createToken();
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
    await tx.insert(sessions).values({ merchantId: merchant!.id, tokenHash, expiresAt });
    return { token, expiresAt };
  });
}

/** The Merchant a session cookie belongs to, or undefined if it's unknown or expired. */
export async function findSessionMerchant(sessionToken: string) {
  const [row] = await getDb()
    .select({ merchant: merchants })
    .from(sessions)
    .innerJoin(merchants, eq(merchants.id, sessions.merchantId))
    .where(and(eq(sessions.tokenHash, hashToken(sessionToken)), gt(sessions.expiresAt, new Date())));
  return row?.merchant;
}

export async function endSession(sessionToken: string) {
  await getDb().delete(sessions).where(eq(sessions.tokenHash, hashToken(sessionToken)));
}
