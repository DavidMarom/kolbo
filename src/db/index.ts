import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "./schema";

// On Vercel many copies of the app run at once, each with its own connections. Closing the ones not
// in use keeps them from adding up.
const IDLE_SECONDS = 5;

export type Database = PostgresJsDatabase<typeof schema>;
export type Transaction = Parameters<Parameters<Database["transaction"]>[0]>[0];

// Kept on globalThis so that hot reloads in development reuse one connection pool.
const globalForDb = globalThis as typeof globalThis & { kolboDb?: Database };

/**
 * Returns the shared database client. It is created on first use, not on import,
 * because `next build` loads every route and has no database to connect to.
 */
export function getDb(): Database {
  if (!globalForDb.kolboDb) {
    const url = process.env.DATABASE_URL;
    if (!url) {
      throw new Error("DATABASE_URL is not set. See .env.example.");
    }
    globalForDb.kolboDb = drizzle(postgres(url, { idle_timeout: IDLE_SECONDS }), { schema, casing: "snake_case" });
  }
  return globalForDb.kolboDb;
}
