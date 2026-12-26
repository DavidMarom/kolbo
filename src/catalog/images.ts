import { and, eq, inArray, notExists } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import { images, variants } from "@/db/schema";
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

/** Deletes those of the images that no Variant uses. Variants of one Product may share an image. */
export async function deleteUnusedImages(tx: Transaction, ids: (string | null)[]) {
  const candidates = ids.filter((id) => id !== null);
  if (candidates.length === 0) return;
  const uses = tx.select({ id: variants.id }).from(variants).where(eq(variants.imageId, images.id));
  await tx.delete(images).where(and(inArray(images.id, candidates), notExists(uses)));
}
