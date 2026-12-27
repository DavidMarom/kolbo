import { customType, integer, pgTable, primaryKey, uuid } from "drizzle-orm/pg-core";
import { createdAt } from "./columns";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/**
 * The parts of a Backup that is being uploaded, because Vercel refuses a large request. They are
 * deleted when the Restore ends, or when another one starts.
 */
export const restoreChunks = pgTable(
  "restore_chunks",
  {
    restoreId: uuid().notNull(),
    position: integer().notNull(),
    data: bytea().notNull(),
    createdAt: createdAt(),
  },
  (t) => [primaryKey({ columns: [t.restoreId, t.position] })],
);
