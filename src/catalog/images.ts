import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { images } from "@/db/schema";
import { isUuid } from "@/db/uuid";

/** An image never changes: a new upload gets a new id. So browsers may cache this address forever. */
export function imageUrl(id: string): string {
  return `/images/${id}`;
}

export async function findImage(id: string) {
  if (!isUuid(id)) return undefined;
  const [image] = await getDb().select().from(images).where(eq(images.id, id));
  return image;
}
