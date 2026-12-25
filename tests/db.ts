import { sql } from "drizzle-orm";
import { expect } from "vitest";
import { getDb } from "@/db";

/** Empties every table and restarts Order Numbers. Call it before each test that writes data. */
export async function resetDb() {
  const tables = await getDb().execute<{ name: string }>(
    sql`select quote_ident(tablename) as name from pg_tables where schemaname = 'public'`,
  );
  await getDb().execute(
    sql.raw(`truncate ${tables.map((t) => t.name).join(", ")} restart identity cascade`),
  );
}

/** Expects the database to refuse the query because of the named constraint. */
export async function expectViolation(query: PromiseLike<unknown>, constraint: string) {
  const error = await Promise.resolve(query).then(
    () => undefined,
    (e: Error) => e,
  );
  expect(error?.cause).toMatchObject({ constraint_name: constraint });
}
