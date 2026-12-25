import { sql } from "drizzle-orm";
import { check, customType, pgTable, text } from "drizzle-orm/pg-core";
import { createdAt, id } from "./columns";

const bytea = customType<{ data: Buffer }>({ dataType: () => "bytea" });

/** Image bytes live here, or in the S3-compatible bucket when one is configured (ADR-0005). */
export const images = pgTable(
  "images",
  {
    id: id(),
    contentType: text().notNull(),
    data: bytea(),
    bucketKey: text().unique("images_bucket_key_unique"),
    createdAt: createdAt(),
  },
  (t) => [check("images_one_location", sql`num_nonnulls(${t.data}, ${t.bucketKey}) = 1`)],
);
