import { eq, inArray } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import type { ImageChange } from "@/catalog/image-input";
import { addImage, deleteUnusedImages } from "@/catalog/images";
import { getDb } from "@/db";
import { categories, products, storeSettings } from "@/db/schema";
import type { HomeSection } from "./home-sections";
import { themeProductDisplay } from "./product-display";
import type { SettingsInput } from "./settings-input";
import { DEFAULT_ANNOUNCEMENT_COLOR, DEFAULT_THEME } from "./themes";

/** What the storefront shows until the Merchant sets a name. */
export const DEFAULT_STORE_NAME = "כלבו";

/** What the Merchant saved. Before the first save there is only the default Theme. */
export async function findStoreSettings() {
  const [row] = await getDb()
    .select({
      name: storeSettings.name,
      logoImageId: storeSettings.logoImageId,
      theme: storeSettings.theme,
      themeColors: storeSettings.themeColors,
      titleFont: storeSettings.titleFont,
      bodyFont: storeSettings.bodyFont,
      productColumns: storeSettings.productColumns,
      productImageShape: storeSettings.productImageShape,
      productCorners: storeSettings.productCorners,
      featuredProductId: storeSettings.featuredProductId,
      homeSections: storeSettings.homeSections,
      bannerEnabled: storeSettings.bannerEnabled,
      bannerImageId: storeSettings.bannerImageId,
      bannerTitle: storeSettings.bannerTitle,
      bannerText: storeSettings.bannerText,
      bannerButton: storeSettings.bannerButton,
      bannerProductId: storeSettings.bannerProductId,
      bannerCategoryId: storeSettings.bannerCategoryId,
      supportPhone: storeSettings.supportPhone,
      supportEmail: storeSettings.supportEmail,
      terms: storeSettings.terms,
      popupEnabled: storeSettings.popupEnabled,
      popupTitle: storeSettings.popupTitle,
      popupText: storeSettings.popupText,
      announcementEnabled: storeSettings.announcementEnabled,
      announcementText: storeSettings.announcementText,
      announcementLink: storeSettings.announcementLink,
      announcementColor: storeSettings.announcementColor,
    })
    .from(storeSettings);
  return (
    row ?? {
      name: null,
      logoImageId: null,
      theme: DEFAULT_THEME,
      themeColors: {},
      titleFont: null,
      bodyFont: null,
      ...themeProductDisplay,
      featuredProductId: null,
      homeSections: null,
      bannerEnabled: false,
      bannerImageId: null,
      bannerTitle: null,
      bannerText: null,
      bannerButton: null,
      bannerProductId: null,
      bannerCategoryId: null,
      supportPhone: null,
      supportEmail: null,
      terms: null,
      popupEnabled: false,
      popupTitle: null,
      popupText: null,
      announcementEnabled: false,
      announcementText: null,
      announcementLink: null,
      announcementColor: DEFAULT_ANNOUNCEMENT_COLOR,
    }
  );
}

/** The settings as the storefront shows them. The layout, the page and its title share one query. */
export const getStore = cache(async () => {
  await connection(); // There is no database while the app is built.
  const { name, ...settings } = await findStoreSettings();
  return { name: name ?? DEFAULT_STORE_NAME, ...settings };
});

export async function updateStoreSettings(
  input: SettingsInput,
  logo?: ImageChange,
  bannerImage?: ImageChange,
) {
  await getDb().transaction(async (tx) => {
    // What was deleted while the form was open goes back to the default: the newest Product, and a
    // banner that leads to every Product. Locked before the settings, in the same order as deleting a
    // Product or a Category does.
    const productIds = [input.featuredProductId, input.bannerProductId].filter((id) => id !== null);
    const existing = productIds.length
      ? await tx
          .select({ id: products.id })
          .from(products)
          .where(inArray(products.id, productIds))
          .for("key share")
      : [];
    const ifExists = (id: string | null) => (existing.some((row) => row.id === id) ? id : null);
    const [bannerCategory] = input.bannerCategoryId
      ? await tx
          .select({ id: categories.id })
          .from(categories)
          .where(eq(categories.id, input.bannerCategoryId))
          .for("key share")
      : [];
    await tx.insert(storeSettings).values({ id: 1 }).onConflictDoNothing();
    // Locked, so that two saves at once can't leave behind an image that nothing uses.
    const [previous] = await tx.select().from(storeSettings).for("update");
    await tx
      .update(storeSettings)
      .set({
        ...input,
        featuredProductId: ifExists(input.featuredProductId),
        bannerProductId: ifExists(input.bannerProductId),
        bannerCategoryId: bannerCategory?.id ?? null,
        logoImageId: logo ? await addImage(tx, logo) : logo, // Drizzle skips undefined.
        bannerImageId: bannerImage ? await addImage(tx, bannerImage) : bannerImage,
      })
      .where(eq(storeSettings.id, 1));
    await deleteUnusedImages(tx, [previous!.logoImageId, previous!.bannerImageId]);
  });
}

/** Arranges the homepage, and leaves the other settings as they are. */
export async function updateHomeSections(homeSections: HomeSection[]) {
  await getDb()
    .insert(storeSettings)
    .values({ id: 1, homeSections })
    .onConflictDoUpdate({ target: storeSettings.id, set: { homeSections } });
}
