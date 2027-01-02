import { sql } from "drizzle-orm";
import { check, integer, pgTable, text } from "drizzle-orm/pg-core";
import { updatedAt } from "./columns";

/**
 * The GitHub token that the Merchant entered in the Admin Panel, which lets the Store update its own
 * code. It has one row, or none. Like `tranzila_settings`, it can't be hashed and isn't in a Backup.
 */
export const githubConnection = pgTable(
  "github_connection",
  {
    id: integer().primaryKey().default(1),
    token: text().notNull(),
    updatedAt: updatedAt(),
  },
  (t) => [
    check("github_connection_one_row", sql`${t.id} = 1`),
    check("github_connection_not_empty", sql`${t.token} <> ''`),
  ],
);
