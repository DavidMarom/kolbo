import { timingSafeEqual } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { merchants, sessions } from "@/db/schema";
import { createToken, hashToken } from "./tokens";

const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * ADMIN_PASSWORD is the only thing that keeps strangers out, and nothing limits how many guesses they
 * make. A shorter one is refused, so that guessing stays hopeless.
 */
const MIN_PASSWORD_LENGTH = 12;

const normalizeEmail = (email: string) => email.trim().toLowerCase();

function readCredentials() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL ?? "");
  const password = process.env.ADMIN_PASSWORD ?? "";
  return email && password.length >= MIN_PASSWORD_LENGTH ? { email, password } : undefined;
}

/** Whether ADMIN_EMAIL and a long enough ADMIN_PASSWORD are set. Until then nobody can sign in. */
export const isSignInConfigured = () => readCredentials() !== undefined;

// Hashing first gives both sides the same length, which timingSafeEqual() needs.
const isSamePassword = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(hashToken(a)), Buffer.from(hashToken(b)));

/**
 * Opens a session for the first Merchant, who signs in with ADMIN_EMAIL and ADMIN_PASSWORD. Returns
 * undefined for anything else.
 */
export async function signIn(typedEmail: string, typedPassword: string) {
  const credentials = readCredentials();
  if (!credentials || !isSamePassword(typedPassword, credentials.password)) return undefined;
  const { email } = credentials;
  if (normalizeEmail(typedEmail) !== email) return undefined;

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
