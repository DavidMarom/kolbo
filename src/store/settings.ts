import { eq } from "drizzle-orm";
import { connection } from "next/server";
import { cache } from "react";
import type { ImageChange } from "@/catalog/image-input";
import { addImage, deleteUnusedImages } from "@/catalog/images";
import { getDb } from "@/db";
import { storeSettings } from "@/db/schema";
import type { SettingsInput } from "./settings-input";

/** What the storefront shows until the Merchant sets a name. */
export const DEFAULT_STORE_NAME = "כלבו";

/** What the Merchant saved. Everything is null before the first save. */
export async function findStoreSettings() {
  const [row] = await getDb()
    .select({ name: storeSettings.name, logoImageId: storeSettings.logoImageId })
    .from(storeSettings);
  return row ?? { name: null, logoImageId: null };
}

/** The name and logo to show in the storefront. The layout, the page and its title share one query. */
export const getStore = cache(async () => {
  await connection(); // There is no database while the app is built.
  const { name, logoImageId } = await findStoreSettings();
  return { name: name ?? DEFAULT_STORE_NAME, logoImageId };
});

export async function updateStoreSettings({ name }: SettingsInput, logo?: ImageChange) {
  await getDb().transaction(async (tx) => {
    await tx.insert(storeSettings).values({ id: 1 }).onConflictDoNothing();
    // Locked, so that two saves at once can't leave behind an image that nothing uses.
    const [previous] = await tx.select().from(storeSettings).for("update");
    await tx
      .update(storeSettings)
      .set({ name, logoImageId: logo ? await addImage(tx, logo) : logo }) // Drizzle skips undefined.
      .where(eq(storeSettings.id, 1));
    await deleteUnusedImages(tx, [previous!.logoImageId]);
  });
}
