import { sql } from "drizzle-orm";
import { boolean, check, integer, jsonb, pgTable, text, uuid } from "drizzle-orm/pg-core";
import type { Font } from "../../store/fonts";
import type { HomeSection } from "../../store/home-sections";
import {
  corners,
  imageShapes,
  type ProductColumns,
} from "../../store/product-display";
import {
  DEFAULT_ANNOUNCEMENT_COLOR,
  DEFAULT_THEME,
  themes,
  type ThemeColors,
} from "../../store/themes";
import { categories, products } from "./catalog";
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
    /** The colors that the Merchant changed, of every Theme and not only the chosen one. */
    themeColors: jsonb().$type<ThemeColors>().notNull().default({}),
    /**
     * The fonts that the Merchant chose, in every Theme. Null means the Theme's own, and so does a
     * font that Kolbo no longer has, so the list can change without a migration.
     */
    titleFont: text().$type<Font>(),
    bodyFont: text().$type<Font>(),
    /** How the lists of Products look. Null means as the Theme has it. */
    productColumns: integer().$type<ProductColumns>(),
    productImageShape: text({ enum: imageShapes }),
    productCorners: text({ enum: corners }),
    /** The Featured Product. Null means the newest one. */
    featuredProductId: uuid().references(() => products.id, { onDelete: "set null" }),
    /** The Sections of the homepage in order. Null until the Merchant arranges them. */
    homeSections: jsonb().$type<HomeSection[]>(),
    /** The Homepage Banner. Its content is kept while it's off. */
    bannerEnabled: boolean().notNull().default(false),
    bannerImageId: uuid().references(() => images.id, { onDelete: "set null" }),
    bannerTitle: text(),
    bannerText: text(),
    /** The words on its button. Null when it has none. */
    bannerButton: text(),
    /** Where its button leads. When both are null, to every Product. */
    bannerProductId: uuid().references(() => products.id, { onDelete: "set null" }),
    bannerCategoryId: uuid().references(() => categories.id, { onDelete: "set null" }),
    /** Customer service, as the Merchant typed them. The footer shows each one that is set. */
    supportPhone: text(),
    supportEmail: text(),
    /** The text of the Terms of Use Page. Null when there is no such Page. */
    terms: text(),
    /** The Entry Pop-up. Its title and text are kept while it's off. */
    popupEnabled: boolean().notNull().default(false),
    popupTitle: text(),
    popupText: text(),
    /** The Announcement Bar. Its content is kept while it's off. */
    announcementEnabled: boolean().notNull().default(false),
    announcementText: text(),
    /** A path in the Store, such as /products, or a full address. */
    announcementLink: text(),
    /** The background, as #rrggbb. */
    announcementColor: text().notNull().default(DEFAULT_ANNOUNCEMENT_COLOR),
  },
  (t) => [
    check("store_settings_one_row", sql`${t.id} = 1`),
    check("store_settings_name_not_empty", sql`${t.name} <> ''`),
    check("store_settings_theme_valid", sql`${t.theme} in ('quiet', 'colorful', 'catalog')`),
    check("store_settings_home_sections_list", sql`jsonb_typeof(${t.homeSections}) = 'array'`),
    check("store_settings_product_columns_valid", sql`${t.productColumns} between 2 and 6`),
    check(
      "store_settings_product_image_shape_valid",
      sql`${t.productImageShape} in ('square', 'portrait', 'landscape')`,
    ),
    check(
      "store_settings_product_corners_valid",
      sql`${t.productCorners} in ('straight', 'rounded')`,
    ),
    check("store_settings_banner_title_not_empty", sql`${t.bannerTitle} <> ''`),
    check("store_settings_banner_text_not_empty", sql`${t.bannerText} <> ''`),
    check("store_settings_banner_button_not_empty", sql`${t.bannerButton} <> ''`),
    check(
      "store_settings_banner_enabled_has_title",
      sql`not ${t.bannerEnabled} or ${t.bannerTitle} is not null`,
    ),
    check(
      "store_settings_banner_one_link",
      sql`num_nonnulls(${t.bannerProductId}, ${t.bannerCategoryId}) <= 1`,
    ),
    check("store_settings_support_phone_not_empty", sql`${t.supportPhone} <> ''`),
    check("store_settings_support_email_not_empty", sql`${t.supportEmail} <> ''`),
    check("store_settings_terms_not_empty", sql`${t.terms} <> ''`),
    check("store_settings_popup_title_not_empty", sql`${t.popupTitle} <> ''`),
    check("store_settings_popup_text_not_empty", sql`${t.popupText} <> ''`),
    check(
      "store_settings_popup_enabled_has_content",
      sql`not ${t.popupEnabled} or ${t.popupTitle} is not null or ${t.popupText} is not null`,
    ),
    check("store_settings_announcement_text_not_empty", sql`${t.announcementText} <> ''`),
    check("store_settings_announcement_link_valid", sql`${t.announcementLink} ~* '^(/|https?://)'`),
    check("store_settings_announcement_color_valid", sql`${t.announcementColor} ~ '^#[0-9a-f]{6}$'`),
    check(
      "store_settings_announcement_enabled_has_text",
      sql`not ${t.announcementEnabled} or ${t.announcementText} is not null`,
    ),
  ],
);
