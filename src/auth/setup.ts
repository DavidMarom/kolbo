import { randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { merchantPasswords, setupCode } from "@/db/schema";
import { hashPassword } from "./passwords";
import { findOrAddMerchant, getSignInMode, normalizeEmail, openSession } from "./sign-in";

// 32 characters, without the ones that look alike (0 and O, 1 and I).
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/** 80 random bits, so there is no need to limit guesses. */
const createCode = () =>
  Array.from(randomBytes(16), (byte) => ALPHABET[byte % ALPHABET.length]).join("");

/** ABCD-EFGH-JKLM-NPQR */
const formatCode = (code: string) => code.match(/.{4}/g)!.join("-");

/**
 * Writes the setup code to the server's log, which only the Store Operator can read. Without it, the
 * first stranger to find a new Store could become its Merchant.
 */
export async function logSetupCode() {
  const db = getDb();
  await db.insert(setupCode).values({ code: createCode() }).onConflictDoNothing();
  const [row] = await db.select().from(setupCode);
  // There is none if the setup was done a moment ago.
  if (row) console.log(`Kolbo setup code: ${formatCode(row.code)}`);
}

/**
 * Makes the first Merchant and signs them in. Returns undefined if the code is wrong, or if the setup
 * was already done.
 */
export async function setUpMerchant(input: { email: string; password: string; code: string }) {
  if ((await getSignInMode()) !== "setup") return undefined;
  const code = input.code.toUpperCase().replace(/[^A-Z0-9]/g, "");
  const passwordHash = await hashPassword(input.password);

  return getDb().transaction(async (tx) => {
    // Deleting the code locks it, so of two people who send it at the same time only one succeeds.
    const used = await tx.delete(setupCode).where(eq(setupCode.code, code)).returning();
    if (used.length === 0 || (await tx.$count(merchantPasswords)) > 0) return undefined;

    const merchant = await findOrAddMerchant(tx, normalizeEmail(input.email));
    await tx.insert(merchantPasswords).values({ merchantId: merchant.id, passwordHash });
    return openSession(tx, merchant.id);
  });
}
