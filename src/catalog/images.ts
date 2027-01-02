import { and, eq, inArray, notExists, or } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import { images, storeSettings, variants } from "@/db/schema";
import { isUuid } from "@/db/uuid";
import type { ImageInput } from "./image-input";

/** An image never changes: a new upload gets a new id. So browsers may cache this address forever. */
export function imageUrl(id: string): string {
  return `/images/${id}`;
}

export async function findImage(id: string) {
  if (!isUuid(id)) return undefined;
  const [image] = await getDb().select().from(images).where(eq(images.id, id));
  return image;
}

export async function addImage(tx: Transaction, image: ImageInput): Promise<string> {
  const [row] = await tx.insert(images).values(image).returning({ id: images.id });
  return row!.id;
}

/**
 * Deletes those of the images that nothing uses any more. Variants of one Product may share an image,
 * and the Store's logo and Homepage Banner have images too.
 */
export async function deleteUnusedImages(tx: Transaction, ids: (string | null)[]) {
  const candidates = ids.filter((id) => id !== null);
  if (candidates.length === 0) return;
  const inVariants = tx
    .select({ id: variants.id })
    .from(variants)
    .where(eq(variants.imageId, images.id));
  const inSettings = tx
    .select({ id: storeSettings.id })
    .from(storeSettings)
    .where(
      or(eq(storeSettings.logoImageId, images.id), eq(storeSettings.bannerImageId, images.id)),
    );
  await tx
    .delete(images)
    .where(and(inArray(images.id, candidates), notExists(inVariants), notExists(inSettings)));
}
