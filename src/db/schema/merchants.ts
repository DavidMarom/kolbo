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

/** An emailed sign-in link that hasn't been used. The row is deleted when the link is used. */
export const signInTokens = pgTable(
  "sign_in_tokens",
  {
    id: id(),
    merchantId: merchantId(),
    /** SHA-256 of the token, so that reading the database doesn't let anyone sign in. */
    tokenHash: text().notNull().unique("sign_in_tokens_token_hash_unique"),
    expiresAt: timestamptz().notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sign_in_tokens_merchant_id_idx").on(t.merchantId)],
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
