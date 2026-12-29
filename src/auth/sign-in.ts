import { timingSafeEqual } from "node:crypto";
import { and, eq, gt, lte } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import { merchantPasswords, merchants, sessions } from "@/db/schema";
import { hashPassword, MIN_PASSWORD_LENGTH, verifyPassword } from "./passwords";
import { createToken, hashToken } from "./tokens";

const SESSION_LIFETIME_MS = 30 * 24 * 60 * 60 * 1000;

export const normalizeEmail = (email: string) => email.trim().toLowerCase();

function readCredentials() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL ?? "");
  const password = process.env.ADMIN_PASSWORD ?? "";
  return email && password.length >= MIN_PASSWORD_LENGTH ? { email, password } : undefined;
}

/**
 * How Merchants sign in:
 * - `env`: with ADMIN_EMAIL and ADMIN_PASSWORD. A password in the database is ignored, so that setting
 *   these is a way back in for a Merchant who forgot theirs.
 * - `misconfigured`: only one of the two is set, or the password is too short. Nobody can sign in.
 * - `database`: neither is set, and a Merchant chose a password on the setup screen.
 * - `setup`: neither is set, and nobody has done that yet.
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
  const mode = await getSignInMode();
  if (mode === "env") return signInFromEnv(typedEmail, typedPassword);
  if (mode === "database") return signInFromDatabase(typedEmail, typedPassword);
  return undefined;
}

async function signInFromDatabase(typedEmail: string, typedPassword: string) {
  const [found] = await getDb()
    .select({ merchantId: merchants.id, passwordHash: merchantPasswords.passwordHash })
    .from(merchants)
    .innerJoin(merchantPasswords, eq(merchantPasswords.merchantId, merchants.id))
    .where(eq(merchants.email, normalizeEmail(typedEmail)));
  if (!found) {
    // Takes as long as a wrong password does, so that the time doesn't tell which addresses exist.
    await hashPassword(typedPassword);
    return undefined;
  }
  if (!(await verifyPassword(typedPassword, found.passwordHash))) return undefined;
  return getDb().transaction((tx) => openSession(tx, found.merchantId));
}

async function signInFromEnv(typedEmail: string, typedPassword: string) {
  const credentials = readCredentials();
  if (!credentials || !isSamePassword(typedPassword, credentials.password)) return undefined;
  const { email } = credentials;
  if (normalizeEmail(typedEmail) !== email) return undefined;

  return getDb().transaction(async (tx) => {
    const merchant = await findOrAddMerchant(tx, email);
    return openSession(tx, merchant.id);
  });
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
