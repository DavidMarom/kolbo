import type { Transaction } from "@/db";
import { sql } from "drizzle-orm";

/*
 * A Backup is gzipped text. Each line is JSON:
 *   {"format":"kolbo-backup","version":1,"createdAt":"…","migrations":[…]}
 *   {"table":"images","rows":2}     then that many lines, each with one row of the table
 *   …                               a table comes after the ones it refers to
 *   {"end":true}
 * Rows are in the form of Postgres's to_jsonb(), and only Postgres reads or writes them.
 */
export const FORMAT = "kolbo-backup";
export const FORMAT_VERSION = 1;

export type BackupHeader = {
  format: typeof FORMAT;
  version: number;
  createdAt: string;
  /** The migrations that the database had, by their time in drizzle/meta/_journal.json. */
  migrations: number[];
};

/** Tables with passwords and keys, or about what is being uploaded now, and not what the Store has. */
export const LEFT_OUT = [
  "sessions",
  "merchant_passwords",
  "tranzila_settings",
  "github_connection",
  "restore_chunks",
];

/** A problem that the Merchant can understand. The message is in Hebrew. */
export class BackupError extends Error {}

/** The tables that a Backup holds: all but LEFT_OUT, so that a new table is never forgotten. */
export async function listBackupTables(tx: Transaction): Promise<string[]> {
  const tables = await tx.execute<{ name: string }>(
    sql`select tablename as name from pg_tables where schemaname = 'public' order by tablename`,
  );
  return tables.map(({ name }) => name).filter((name) => !LEFT_OUT.includes(name));
}

export async function listAppliedMigrations(tx: Transaction): Promise<number[]> {
  const rows = await tx.execute<{ time: string }>(
    sql`select created_at::text as time from drizzle.__drizzle_migrations order by created_at`,
  );
  return rows.map(({ time }) => Number(time));
}
