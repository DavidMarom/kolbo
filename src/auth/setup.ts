import { sql } from "drizzle-orm";
import { getDb } from "@/db";
import { merchantPasswords } from "@/db/schema";
import { hashPassword } from "./passwords";
import { findOrAddMerchant, getSignInMode, normalizeEmail, openSession } from "./sign-in";

/**
 * Makes the first Merchant and signs them in. Returns undefined if the setup was already done.
 *
 * Nothing proves that this is the person who deployed the Store. Whoever opens the setup screen first
 * becomes the Merchant, because a code to copy was too technical for the people who install Kolbo.
 */
export async function setUpMerchant(input: { email: string; password: string }) {
  if ((await getSignInMode()) !== "setup") return undefined;
  const passwordHash = await hashPassword(input.password);

  return getDb().transaction(async (tx) => {
    // Of two people who send the form at the same time, the second waits here and is then refused.
    await tx.execute(sql`lock table ${merchantPasswords} in share row exclusive mode`);
    if ((await tx.$count(merchantPasswords)) > 0) return undefined;

    const merchant = await findOrAddMerchant(tx, normalizeEmail(input.email));
    await tx.insert(merchantPasswords).values({ merchantId: merchant.id, passwordHash });
    return openSession(tx, merchant.id);
  });
}
