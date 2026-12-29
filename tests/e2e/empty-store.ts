import postgres from "postgres";
import { E2E_DATABASE_URL } from "./config";

/** Turns the Store into a new one. The other tests expect that too. */
export async function emptyStore() {
  const client = postgres(E2E_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    const tables = await client`select tablename from pg_tables where schemaname = 'public'`;
    const names = tables.map(({ tablename }) => tablename as string);
    await client`truncate ${client(names)} restart identity cascade`;
  } finally {
    await client.end();
  }
}
