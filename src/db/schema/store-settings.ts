import { sql } from "drizzle-orm";
import { check, integer, pgTable, text, uuid } from "drizzle-orm/pg-core";
import { DEFAULT_THEME, themes } from "../../store/themes";
import { images } from "./images";

/** What the Merchant sets for the whole Store. It has one row, or none before the first save. */
export const storeSettings = pgTable(
  "store_settings",
  {
    id: integer().primaryKey().default(1),
    /** Null when the Merchant hasn't set one. */
    name: text(),
    logoImageId: uuid().references(() => images.id, { onDelete: "set null" }),
    theme: text({ enum: themes }).notNull().default(DEFAULT_THEME),
  },
  (t) => [
    check("store_settings_one_row", sql`${t.id} = 1`),
    check("store_settings_name_not_empty", sql`${t.name} <> ''`),
    check("store_settings_theme_valid", sql`${t.theme} in ('quiet', 'colorful', 'catalog')`),
  ],
);
