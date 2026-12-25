import { and, eq, gt, lte } from "drizzle-orm";
import { getDb } from "@/db";
import { merchants, sessions, signInTokens } from "@/db/schema";
import { sendEmail } from "@/email/send";
import { signInEmail } from "@/email/sign-in-email";
import { createToken, hashToken } from "./tokens";

const MINUTE = 60 * 1000;
const LINK_LIFETIME_MINUTES = 30;
const RESEND_DELAY_MS = MINUTE;
const SESSION_LIFETIME_MS = 30 * 24 * 60 * MINUTE;

const normalizeEmail = (email: string) => email.trim().toLowerCase();

/** Makes ADMIN_EMAIL a Merchant. Returns the Merchant only if it was added just now. */
async function addAdminEmailMerchant() {
  const email = normalizeEmail(process.env.ADMIN_EMAIL ?? "");
  if (!email) return undefined;
  const [added] = await getDb()
    .insert(merchants)
    .values({ email })
    .onConflictDoNothing()
    .returning();
  return added;
}

/** On first boot, emails the ADMIN_EMAIL Merchant a sign-in link. Later boots do nothing. */
export async function welcomeFirstMerchant() {
  const added = await addAdminEmailMerchant();
  if (added) await sendSignInLink(added);
}

/** Emails a sign-in link if the address belongs to a Merchant. The caller must not reveal which. */
export async function requestSignInLink(email: string) {
  // Covers a Store whose database wasn't ready on first boot.
  await addAdminEmailMerchant();

  const db = getDb();
  const [merchant] = await db
    .select()
    .from(merchants)
    .where(eq(merchants.email, normalizeEmail(email)));
  if (!merchant) return;

  const recentLinks = await db.$count(
    signInTokens,
    and(
      eq(signInTokens.merchantId, merchant.id),
      gt(signInTokens.createdAt, new Date(Date.now() - RESEND_DELAY_MS)),
    ),
  );
  if (recentLinks === 0) await sendSignInLink(merchant);
}

async function sendSignInLink(merchant: typeof merchants.$inferSelect) {
  // Never built from the request's Host header, which the sender of the request controls.
  const appUrl = process.env.APP_URL;
  if (!appUrl) throw new Error("APP_URL is not set. See .env.example.");

  const db = getDb();
  const { token, tokenHash } = createToken();
  await db.delete(signInTokens).where(lte(signInTokens.expiresAt, new Date()));
  await db.insert(signInTokens).values({
    merchantId: merchant.id,
    tokenHash,
    expiresAt: new Date(Date.now() + LINK_LIFETIME_MINUTES * MINUTE),
  });

  const url = `${appUrl}/admin/sign-in/confirm?token=${token}`;
  try {
    await sendEmail({ to: merchant.email, ...signInEmail(url, LINK_LIFETIME_MINUTES) });
  } catch (error) {
    // Otherwise the resend delay would block the next attempt.
    await db.delete(signInTokens).where(eq(signInTokens.tokenHash, tokenHash));
    throw error;
  }
}

/** Uses up a sign-in link and opens a session. Returns undefined if the link isn't valid. */
export async function signInWithToken(token: string) {
  return getDb().transaction(async (tx) => {
    // One atomic delete, so that two requests can't both use the link.
    const [used] = await tx
      .delete(signInTokens)
      .where(and(eq(signInTokens.tokenHash, hashToken(token)), gt(signInTokens.expiresAt, new Date())))
      .returning();
    if (!used) return undefined;

    await tx.delete(sessions).where(lte(sessions.expiresAt, new Date()));
    const session = createToken();
    const expiresAt = new Date(Date.now() + SESSION_LIFETIME_MS);
    await tx
      .insert(sessions)
      .values({ merchantId: used.merchantId, tokenHash: session.tokenHash, expiresAt });
    return { token: session.token, expiresAt };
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
