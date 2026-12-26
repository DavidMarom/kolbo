import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import type { ImageChange } from "@/catalog/image-input";
import { addImage, deleteUnusedImages } from "@/catalog/images";
import { getDb } from "@/db";
import { storeSettings } from "@/db/schema";
import type { SettingsInput } from "./settings-input";
import { DEFAULT_THEME } from "./themes";

/** What the storefront shows until the Merchant sets a name. */
export const DEFAULT_STORE_NAME = "כלבו";

/** What the Merchant saved. Before the first save there is no name or logo, only the default Theme. */
export async function findStoreSettings() {
  const [row] = await getDb()
    .select({
      name: storeSettings.name,
      logoImageId: storeSettings.logoImageId,
      theme: storeSettings.theme,
    })
    .from(storeSettings);
  return row ?? { name: null, logoImageId: null, theme: DEFAULT_THEME };
}

/** The name, logo and Theme of the storefront. The layout, the page and its title share one query. */
export const getStore = cache(async () => {
  await connection(); // There is no database while the app is built.
  const { name, ...settings } = await findStoreSettings();
  return { name: name ?? DEFAULT_STORE_NAME, ...settings };
});

export async function updateStoreSettings({ name, theme }: SettingsInput, logo?: ImageChange) {
  await getDb().transaction(async (tx) => {
    await tx.insert(storeSettings).values({ id: 1 }).onConflictDoNothing();
    // Locked, so that two saves at once can't leave behind an image that nothing uses.
    const [previous] = await tx.select().from(storeSettings).for("update");
    await tx
      .update(storeSettings)
      .set({
        name,
        theme,
        logoImageId: logo ? await addImage(tx, logo) : logo, // Drizzle skips undefined.
      })
      .where(eq(storeSettings.id, 1));
    await deleteUnusedImages(tx, [previous!.logoImageId]);
  });
}
