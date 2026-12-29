import { sql } from "drizzle-orm";
import { check, index, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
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
 * The password of a Merchant who chose it on the setup screen. It isn't a column of `merchants`,
 * because a Backup holds that table and must not hold passwords.
 */
export const merchantPasswords = pgTable("merchant_passwords", {
  merchantId: merchantId().primaryKey(),
  /** Written by hashPassword() in src/auth/passwords.ts. */
  passwordHash: text().notNull(),
  createdAt: createdAt(),
});

/**
 * The one-time code that opens the setup screen. It has one row, or none when nobody has opened the
 * screen yet or the setup is done. The code isn't hashed, because it goes to the server's log again
 * each time the screen is opened.
 */
export const setupCode = pgTable(
  "setup_code",
  {
    id: integer().primaryKey().default(1),
    code: text().notNull(),
    createdAt: createdAt(),
  },
  (t) => [check("setup_code_one_row", sql`${t.id} = 1`)],
);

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
