import { PassThrough, type Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { createGzip } from "node:zlib";
import { sql } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import {
  type BackupHeader,
  FORMAT,
  FORMAT_VERSION,
  listAppliedMigrations,
  listBackupTables,
} from "./format";

/** How many rows to hold in memory at once. An image can take several megabytes. */
const batchSize = (table: string) => (table === "images" ? 4 : 500);

/** Writes a Backup of the whole Store, as it is at this moment. */
export function exportBackup(): Readable {
  const file = new PassThrough();
  // One snapshot, so that an Order made meanwhile is either all in the file or not in it at all.
  getDb()
    .transaction((tx) => pipeline(backupLines(tx), createGzip(), file), {
      isolationLevel: "repeatable read",
      accessMode: "read only",
    })
    .catch((error: Error & { code?: string }) => {
      // Breaks off the download, so that half a file doesn't look like a whole one.
      file.destroy(error);
      // This one means that the browser stopped the download.
      if (error.code !== "ERR_STREAM_PREMATURE_CLOSE") console.error("The Backup failed:", error);
    });
  return file;
}

async function* backupLines(tx: Transaction): AsyncGenerator<string> {
  const header: BackupHeader = {
    format: FORMAT,
    version: FORMAT_VERSION,
    createdAt: new Date().toISOString(),
    migrations: await listAppliedMigrations(tx),
  };
  yield `${JSON.stringify(header)}\n`;

  for (const table of await sortByReferences(tx, await listBackupTables(tx))) {
    const name = sql.identifier(table);
    const [count] = await tx.execute<{ rows: number }>(
      sql`select count(*)::integer as rows from ${name}`,
    );
    yield `${JSON.stringify({ table, rows: count!.rows })}\n`;
    // Oldest first, because a row can refer to an older one in its own table, as a refund does.
    const [oldestFirst] = await tx.execute(
      sql`select 1 from information_schema.columns
        where table_schema = 'public' and table_name = ${table} and column_name = 'created_at'`,
    );
    await tx.execute(
      sql`declare backup_rows no scroll cursor for select to_jsonb(t)::text as row from ${name} t ${
        oldestFirst ? sql`order by created_at` : sql``
      }`,
    );
    while (true) {
      const rows = await tx.execute<{ row: string }>(
        sql.raw(`fetch ${batchSize(table)} from backup_rows`),
      );
      if (rows.length === 0) break;
      for (const { row } of rows) yield `${row}\n`;
    }
    await tx.execute(sql`close backup_rows`);
  }
  yield `${JSON.stringify({ end: true })}\n`;
}

/** Puts every table after the ones that its foreign keys refer to. */
async function sortByReferences(tx: Transaction, tables: string[]): Promise<string[]> {
  const references = await tx.execute<{ from: string; to: string }>(
    sql`select a.relname as "from", b.relname as "to" from pg_constraint c
      join pg_class a on a.oid = c.conrelid
      join pg_class b on b.oid = c.confrelid
      where c.contype = 'f' and c.connamespace = 'public'::regnamespace and a.oid <> b.oid`,
  );
  const sorted: string[] = [];
  let left = tables;
  while (left.length > 0) {
    const ready = left.filter(
      (table) => !references.some(({ from, to }) => from === table && left.includes(to)),
    );
    if (ready.length === 0) throw new Error(`Tables refer to each other: ${left.join(", ")}`);
    sorted.push(...ready);
    left = left.filter((table) => !ready.includes(table));
  }
  return sorted;
}
