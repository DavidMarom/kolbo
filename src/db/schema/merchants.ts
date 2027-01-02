import { sql } from "drizzle-orm";
import { check, index, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { createdAt, id, timestamptz } from "./columns";

export const merchants = pgTable(
  "merchants",
  {
    id: id(),
    email: text().notNull().unique(),
    createdAt: createdAt(),
  },
  (t) => [check("merchants_email_lowercase", sql`${t.email} = lower(${t.email})`)],
);

const merchantId = () =>
  uuid()
    .notNull()
    .references(() => merchants.id, { onDelete: "cascade" });

/**
 * The password of a Merchant, chosen on the setup screen or in the Merchants screen. It isn't a column
 * of `merchants`, because a Backup holds that table and must not hold passwords.
 */
export const merchantPasswords = pgTable("merchant_passwords", {
  merchantId: merchantId().primaryKey(),
  /** Written by hashPassword() in src/auth/passwords.ts. */
  passwordHash: text().notNull(),
  /**
   * The hash of the ADMIN_PASSWORD that this password took the place of. That one no longer signs in,
   * but a new ADMIN_PASSWORD does.
   */
  replacedEnvPasswordHash: text(),
  createdAt: createdAt(),
});

/** A browser in which a Merchant is signed in. */
export const sessions = pgTable(
  "sessions",
  {
    id: id(),
    merchantId: merchantId(),
    /** SHA-256 of the session cookie's value. */
    tokenHash: text().notNull().unique("sessions_token_hash_unique"),
    expiresAt: timestamptz().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_merchant_id_idx").on(t.merchantId)],
);
