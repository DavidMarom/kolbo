import { timingSafeEqual } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import { merchantPasswords, merchants, sessions } from "@/db/schema";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "./passwords";
import { createToken, hashToken } from "./tokens";

const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** ADMIN_EMAIL and ADMIN_PASSWORD, or undefined if they can't be used. */
export function readCredentials() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL ?? "");
  const password = process.env.ADMIN_PASSWORD ?? "";
  return email && password.length >= MIN_PASSWORD_LENGTH ? { email, password } : undefined;
}

/**
 * How Merchants sign in:
 * - `env`: ADMIN_EMAIL signs in with ADMIN_PASSWORD, until that Merchant changes the password in the
 *   Admin Panel. The others sign in with the password they have in the database.
 * - `misconfigured`: only one of the two is set, or the password is too short. Nobody can sign in.
 * - `database`: neither is set, and there is a password in the database.
 * - `setup`: neither is set, and nobody chose a password yet.
 */
export async function getSignInMode(): Promise<"env" | "misconfigured" | "database" | "setup"> {
  if (readCredentials()) return "env";
  if (process.env.ADMIN_EMAIL?.trim() || process.env.ADMIN_PASSWORD) return "misconfigured";
  return (await getDb().$count(merchantPasswords)) > 0 ? "database" : "setup";
}

// Hashing first gives both sides the same length, which timingSafeEqual() needs.
const isSamePassword = (a: string, b: string) =>
  timingSafeEqual(Buffer.from(hashToken(a)), Buffer.from(hashToken(b)));

/** Opens a session for a Merchant, or returns undefined if the address or the password is wrong. */
export async function signIn(typedEmail: string, typedPassword: string) {
  const email = normalizeEmail(typedEmail);
  if (!(await isRightPassword(email, typedPassword))) return undefined;
  return getDb().transaction(async (tx) => {
    const merchant = await findOrAddMerchant(tx, email);
    return openSession(tx, merchant.id);
  });
}

/** The address must be normalized. */
export async function isRightPassword(email: string, typedPassword: string): Promise<boolean> {
  if ((await getSignInMode()) === "misconfigured") return false;
  const credentials = readCredentials();
  const env = credentials?.email === email ? credentials : undefined;
  const [saved] = await getDb()
    .select({
      passwordHash: merchantPasswords.passwordHash,
      replacedEnvPasswordHash: merchantPasswords.replacedEnvPasswordHash,
    })
    .from(merchants)
    .innerJoin(merchantPasswords, eq(merchantPasswords.merchantId, merchants.id))
    .where(eq(merchants.email, email));
  const isReplaced = async (envPassword: string) =>
    !!saved?.replacedEnvPasswordHash &&
    (await verifyPassword(envPassword, saved.replacedEnvPasswordHash));

  if (env && isSamePassword(typedPassword, env.password) && !(await isReplaced(env.password))) {
    return true;
  }
  if (!saved) {
    // Takes as long as a wrong password does, so that the time doesn't tell which addresses exist.
    await hashPassword(typedPassword);
    return false;
  }
  if (!(await verifyPassword(typedPassword, saved.passwordHash))) return false;
  // A new ADMIN_PASSWORD turns off the one in the database, which may have been forgotten or stolen.
  return !env || isReplaced(env.password);
}

/** The address must be normalized. */
export async function findOrAddMerchant(tx: Transaction, email: string) {
  await tx.insert(merchants).values({ email }).onConflictDoNothing();
  const [merchant] = await tx.select().from(merchants).where(eq(merchants.email, email));
  return merchant!;
}

export async function openSession(tx: Transaction, merchantId: string) {
  await tx.delete(sessions).where(lte(sessions.expiresAt, new Date()));
  const { token, tokenHash } = createToken();
  const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
  await tx.insert(sessions).values({ merchantId, tokenHash, expiresAt });
  return { token, expiresAt };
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
