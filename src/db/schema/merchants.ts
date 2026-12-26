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
