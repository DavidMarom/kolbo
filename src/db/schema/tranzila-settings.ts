import { sql } from "drizzle-orm";
import { check, integer, pgTable, text } from "drizzle-orm/pg-core";
import { updatedAt } from "./columns";

/**
 * The Tranzila terminal and API keys that the Merchant entered in the Admin Panel. It has one row, or
 * none when they entered nothing. It isn't part of `store_settings`, because a Backup holds that
 * table and must not hold the keys. They can't be hashed, because each call to Tranzila needs them.
 */
export const tranzilaSettings = pgTable(
  "tranzila_settings",
  {
    id: integer().primaryKey().default(1),
    terminal: text().notNull(),
    appKey: text().notNull(),
    secret: text().notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("tranzila_settings_one_row", sql`${t.id} = 1`),
    check(
      "tranzila_settings_not_empty",
      sql`${t.terminal} <> '' and ${t.appKey} <> '' and ${t.secret} <> ''`,
    ),
  ],
);
