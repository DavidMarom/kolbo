import { randomUUID } from "node:crypto";
import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { eq, sql } from "drizzle-orm";
import { readMigrationFiles } from "drizzle-orm/migrator";
import { getDb, type Transaction } from "@/db";
import { restoreChunks } from "@/db/schema";
import {
  BackupError,
  type BackupHeader,
  FORMAT,
  FORMAT_VERSION,
  listAppliedMigrations,
  listBackupTables,
} from "./format";

/** Holds the tables of the new Store until the Restore succeeds. */
const ASIDE = sql.identifier("kolbo_before_restore");
/** Rows are sent to the database in batches of about this many characters. */
const BATCH_LENGTH = 4 * 1024 * 1024;

const DAMAGED = "הקובץ פגום או לא שלם. כדאי להוריד את הגיבוי שוב ולנסות מחדש.";
const NOT_A_BACKUP = "זה לא קובץ גיבוי של כלבו.";

/** What stops a Restore, by table. All the other tables only add to these. */
const contentLabels: Record<string, string> = {
  products: "מוצרים",
  categories: "קטגוריות",
  shipping_methods: "שיטות משלוח",
  orders: "הזמנות",
  coupons: "קופונים",
};
/** A new Store may already have these, and a Restore replaces them. */
const REPLACED = ["merchants", "store_settings", "images"];

/** What the Store already has, in Hebrew. A Restore is possible only when there is nothing. */
export async function listStoreContent(): Promise<string[]> {
  return getDb().transaction(findContent);
}

async function findContent(tx: Transaction): Promise<string[]> {
  const found: string[] = [];
  for (const table of await listBackupTables(tx)) {
    if (REPLACED.includes(table)) continue;
    const [row] = await tx.execute(sql`select 1 from ${sql.identifier(table)} limit 1`);
    if (row) found.push(table);
  }
  const labels = found.flatMap((table) => contentLabels[table] ?? []);
  return labels.length > 0 ? labels : found;
}

/** Returns the id of a new upload, and deletes what an earlier one left behind. */
export async function startRestore(): Promise<string> {
  await getDb().delete(restoreChunks);
  return randomUUID();
}

/** Keeps one part of the file. */
export async function addRestoreChunk(restoreId: string, position: number, data: Buffer) {
  await getDb().insert(restoreChunks).values({ restoreId, position, data });
}

/**
 * Fills a new Store from an uploaded Backup, or changes nothing and throws. It throws a BackupError
 * for anything the Merchant can do something about.
 *
 * The Backup may come from an older version of Kolbo. So the tables are made again as they were in
 * that version, filled, and then brought up to date by the same migrations as any other Store.
 */
export async function restoreBackup(restoreId: string) {
  try {
    await getDb().transaction(async (tx) => {
      const tables = (await listBackupTables(tx)).map((name) => sql.identifier(name));
      await tx.execute(sql`lock table ${sql.join(tables, sql`, `)} in access exclusive mode`);
      if ((await findContent(tx)).length > 0) {
        throw new BackupError("בחנות כבר יש נתונים, ואפשר לייבא גיבוי רק לחנות חדשה.");
      }

      const applied = await listAppliedMigrations(tx);
      await moveTablesAside(tx);

      const lines = readLines(readChunks(tx, restoreId));
      try {
        const header = parseHeader(await nextLine(lines, NOT_A_BACKUP));
        if (header.migrations.some((time, i) => time !== applied[i])) {
          throw new BackupError(
            "הגיבוי נוצר בגרסה חדשה יותר או שונה של כלבו. צריך לעדכן את החנות הזו לאותה גרסה, ואז לייבא.",
          );
        }
        const migrations = readMigrationFiles({ migrationsFolder: "drizzle" }).filter(
          ({ folderMillis }) => applied.includes(folderMillis),
        );
        const migrate = async (wanted: typeof migrations) => {
          for (const statement of wanted.flatMap((migration) => migration.sql)) {
            await tx.execute(sql.raw(statement));
          }
        };
        const inBackup = (time: number) => header.migrations.includes(time);
        await migrate(migrations.filter(({ folderMillis }) => inBackup(folderMillis)));
        await loadTables(tx, lines);
        await migrate(migrations.filter(({ folderMillis }) => !inBackup(folderMillis)));
      } finally {
        await lines.return(undefined);
      }

      await keepSignedIn(tx);
      // The keys aren't in the Backup, so a connection that the new Store already has stays.
      await tx.execute(
        sql`insert into public.tranzila_settings select * from ${ASIDE}.tranzila_settings`,
      );
      await tx.execute(
        sql`insert into public.github_connection select * from ${ASIDE}.github_connection`,
      );
      await tx.execute(sql`drop schema ${ASIDE} cascade`);
    });
  } finally {
    await getDb().delete(restoreChunks).where(eq(restoreChunks.restoreId, restoreId));
  }
}

async function moveTablesAside(tx: Transaction) {
  // Otherwise the log lists every table that is dropped with the schema at the end.
  await tx.execute(sql`set local client_min_messages = warning`);
  await tx.execute(sql`create schema ${ASIDE}`);
  const tables = await tx.execute<{ name: string }>(
    sql`select tablename as name from pg_tables where schemaname = 'public'`,
  );
  for (const { name } of tables) {
    await tx.execute(sql`alter table public.${sql.identifier(name)} set schema ${ASIDE}`);
  }
}

/** Keeps the Merchant who is restoring signed in, with the same password. Their address may be in the Backup too. */
async function keepSignedIn(tx: Transaction) {
  await tx.execute(
    sql`delete from public.merchants m using ${ASIDE}.merchants a where m.email = a.email or m.id = a.id`,
  );
  await tx.execute(sql`insert into public.merchants select * from ${ASIDE}.merchants`);
  await tx.execute(
    sql`insert into public.merchant_passwords select * from ${ASIDE}.merchant_passwords`,
  );
  await tx.execute(sql`insert into public.sessions select * from ${ASIDE}.sessions`);
}

async function loadTables(tx: Transaction, lines: AsyncGenerator<string>) {
  const tables = await listBackupTables(tx);
  while (true) {
    const section = parseJson(await nextLine(lines));
    if (section.end === true) break;
    const { table, rows } = section;
    if (typeof table !== "string" || !tables.includes(table) || typeof rows !== "number") {
      throw new BackupError(DAMAGED);
    }
    const insert = await prepareInsert(tx, table);
    let batch: string[] = [];
    let length = 0;
    for (let i = 0; i < rows; i++) {
      const row = await nextLine(lines);
      batch.push(row);
      length += row.length;
      if (length >= BATCH_LENGTH || i === rows - 1) {
        await insert(`[${batch.join(",")}]`);
        batch = [];
        length = 0;
      }
    }
    await continueNumbering(tx, table);
  }
  // Reads to the end of the file, where gzip keeps the checksum of all of it.
  if (!(await lines.next()).done) throw new BackupError(DAMAGED);
}

async function prepareInsert(tx: Transaction, table: string) {
  const columns = await tx.execute<{ name: string }>(
    sql`select column_name as name from information_schema.columns
      where table_schema = 'public' and table_name = ${table} and is_generated = 'NEVER'`,
  );
  const names = sql.join(
    columns.map(({ name }) => sql.identifier(name)),
    sql`, `,
  );
  const name = sql.identifier(table);
  return (rows: string) =>
    tx.execute(
      sql`insert into public.${name} (${names}) overriding system value
        select ${names} from jsonb_populate_recordset(null::public.${name}, ${rows}::text::jsonb)`,
    );
}

/** Makes a numbered column, such as the Order Number, go on from the highest one in the Backup. */
async function continueNumbering(tx: Transaction, table: string) {
  const columns = await tx.execute<{ name: string; sequence: string }>(
    sql`select column_name as name,
        pg_get_serial_sequence(format('public.%I', table_name), column_name) as sequence
      from information_schema.columns
      where table_schema = 'public' and table_name = ${table}
        and pg_get_serial_sequence(format('public.%I', table_name), column_name) is not null`,
  );
  for (const { name, sequence } of columns) {
    const column = sql.identifier(name);
    await tx.execute(
      sql`select setval(${sequence}::regclass, max(${column}))
        from public.${sql.identifier(table)} having max(${column}) is not null`,
    );
  }
}

/** Reads the parts of the file one at a time, after moveTablesAside(). */
async function* readChunks(tx: Transaction, restoreId: string): AsyncGenerator<Buffer> {
  for (let position = -1; ; ) {
    const [chunk] = await tx.execute<{ position: number; data: Buffer }>(
      sql`select position, data from ${ASIDE}.restore_chunks
        where restore_id = ${restoreId} and position > ${position} order by position limit 1`,
    );
    if (!chunk) return;
    position = chunk.position;
    yield chunk.data;
  }
}

async function* readLines(chunks: AsyncGenerator<Buffer>): AsyncGenerator<string> {
  const source = Readable.from(chunks);
  const text = createGunzip();
  source.on("error", (error) => text.destroy(error));
  source.pipe(text);
  const decoder = new TextDecoder();
  let parts: string[] = [];
  try {
    for await (const bytes of text) {
      const [first, ...rest] = decoder.decode(bytes as Buffer, { stream: true }).split("\n");
      parts.push(first!);
      for (const next of rest) {
        yield parts.join("");
        parts = [next];
      }
    }
  } catch (error) {
    // zlib's own errors, such as a wrong checksum or a file that ends too early.
    const { code, message } = error as { code?: string; message: string };
    if (message === "incorrect header check") throw new BackupError(NOT_A_BACKUP);
    if (code === "Z_DATA_ERROR" || code === "Z_BUF_ERROR") throw new BackupError(DAMAGED);
    throw error;
  } finally {
    source.destroy();
  }
  if (parts.join("") !== "") throw new BackupError(DAMAGED);
}

async function nextLine(lines: AsyncGenerator<string>, problem = DAMAGED): Promise<string> {
  const { value, done } = await lines.next();
  if (done) throw new BackupError(problem);
  return value;
}

function parseJson(line: string): Record<string, unknown> {
  try {
    const value: unknown = JSON.parse(line);
    if (typeof value === "object" && value !== null) return value as Record<string, unknown>;
  } catch {}
  throw new BackupError(DAMAGED);
}

function parseHeader(line: string): BackupHeader {
  const header = parseJson(line);
  if (header.format !== FORMAT || !Array.isArray(header.migrations)) {
    throw new BackupError(NOT_A_BACKUP);
  }
  if (header.version !== FORMAT_VERSION) {
    throw new BackupError("הגיבוי נוצר בגרסה חדשה יותר של כלבו. צריך לעדכן את החנות הזו, ואז לייבא.");
  }
  return header as BackupHeader;
}
