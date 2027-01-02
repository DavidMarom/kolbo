import { and, asc, eq, ne, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { merchantPasswords, merchants, sessions } from "@/db/schema";
import { hashPassword } from "./passwords";
import { findOrAddMerchant, isRightPassword, normalizeEmail, readCredentials } from "./sign-in";
import { hashToken } from "./tokens";

/** Every Merchant, oldest first. */
export async function listMerchants() {
  const env = readCredentials();
  const rows = await getDb()
    .select({
      id: merchants.id,
      email: merchants.email,
      hasPassword: sql<boolean>`${merchantPasswords.merchantId} is not null`,
    })
    .from(merchants)
    .leftJoin(merchantPasswords, eq(merchantPasswords.merchantId, merchants.id))
    .orderBy(asc(merchants.createdAt), asc(merchants.email));
  return rows.map(({ id, email, hasPassword }) => {
    const isFromEnv = email === env?.email;
    return {
      id,
      email,
      /** ADMIN_EMAIL. Deleting it would do nothing, since ADMIN_PASSWORD would sign it in again. */
      isFromEnv,
      /** False for one that came from a Backup, which holds no passwords. */
      canSignIn: hasPassword || isFromEnv,
    };
  });
}

/**
 * Adds a Merchant, or gives a password to one who has none. Returns undefined if the address already
 * signs in.
 */
export async function addMerchant(input: { email: string; password: string }) {
  const email = normalizeEmail(input.email);
  if (email === readCredentials()?.email) return undefined;
  const passwordHash = await hashPassword(input.password);
  return getDb().transaction(async (tx) => {
    const merchant = await findOrAddMerchant(tx, email);
    const [added] = await tx
      .insert(merchantPasswords)
      .values({ merchantId: merchant.id, passwordHash })
      .onConflictDoNothing()
      .returning();
    return added && merchant;
  });
}

/**
 * Deletes a Merchant, which also signs them out everywhere. Returns false, and deletes nothing, for
 * the one who asks, for ADMIN_EMAIL, and when nobody would be left with a password: the setup screen
 * would then open to everyone.
 */
export async function deleteMerchant(id: string, askedBy: string): Promise<boolean> {
  if (id === askedBy) return false;
  const env = readCredentials();
  return getDb().transaction(async (tx) => {
    // Of two Merchants who delete each other at the same time, the second waits here and is refused.
    await tx.execute(sql`lock table ${merchants} in share row exclusive mode`);
    const all = await tx
      .select({ id: merchants.id, email: merchants.email, hasPassword: merchantPasswords.merchantId })
      .from(merchants)
      .leftJoin(merchantPasswords, eq(merchantPasswords.merchantId, merchants.id));
    const found = all.find((merchant) => merchant.id === id);
    if (!found || found.email === env?.email) return false;
    if (!all.some((merchant) => merchant.id === askedBy)) return false;
    const isLastPassword =
      found.hasPassword && !all.some((merchant) => merchant.id !== id && merchant.hasPassword);
    if (!env && isLastPassword) return false;
    await tx.delete(merchants).where(eq(merchants.id, id));
    return true;
  });
}

/**
 * Saves a new password in the database, and signs the Merchant out of every other browser. Returns
 * false if the current password is wrong.
 */
export async function changePassword(
  merchant: { id: string; email: string },
  input: { current: string; password: string; sessionToken: string },
): Promise<boolean> {
  if (!(await isRightPassword(merchant.email, input.current))) return false;
  const env = readCredentials();
  const saved = {
    passwordHash: await hashPassword(input.password),
    ...(env?.email === merchant.email && {
      replacedEnvPasswordHash: await hashPassword(env.password),
    }),
  };
  await getDb().transaction(async (tx) => {
    await tx
      .insert(merchantPasswords)
      .values({ merchantId: merchant.id, ...saved })
      .onConflictDoUpdate({ target: merchantPasswords.merchantId, set: saved });
    await tx
      .delete(sessions)
      .where(
        and(
          eq(sessions.merchantId, merchant.id),
          ne(sessions.tokenHash, hashToken(input.sessionToken)),
        ),
      );
  });
  return true;
}
