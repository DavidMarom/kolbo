import { asc, eq, max } from "drizzle-orm";
import { getDb } from "@/db";
import { shippingMethods } from "@/db/schema";
import { isUuid } from "@/db/uuid";
import type { ShippingMethodInput } from "./shipping-input";

const inOrder = [asc(shippingMethods.position), asc(shippingMethods.createdAt)];

export function listShippingMethods() {
  return getDb().query.shippingMethods.findMany({ orderBy: inOrder });
}

export async function findShippingMethod(id: string) {
  if (!isUuid(id)) return undefined;
  return getDb().query.shippingMethods.findFirst({ where: eq(shippingMethods.id, id) });
}

/** Adds a Shipping Method after the others. */
export async function createShippingMethod(input: ShippingMethodInput) {
  return getDb().transaction(async (tx) => {
    const [last] = await tx
      .select({ position: max(shippingMethods.position) })
      .from(shippingMethods);
    const [method] = await tx
      .insert(shippingMethods)
      .values({ ...input, position: (last?.position ?? -1) + 1 })
      .returning();
    return method!;
  });
}

/** Returns false if there is no such Shipping Method. Orders keep the details they were made with. */
export async function updateShippingMethod(
  id: string,
  input: ShippingMethodInput,
): Promise<boolean> {
  if (!isUuid(id)) return false;
  const updated = await getDb()
    .update(shippingMethods)
    .set(input)
    .where(eq(shippingMethods.id, id))
    .returning({ id: shippingMethods.id });
  return updated.length > 0;
}

/** Moves a Shipping Method one place up or down. */
export async function moveShippingMethod(id: string, direction: "up" | "down") {
  await getDb().transaction(async (tx) => {
    const rows = await tx
      .select()
      .from(shippingMethods)
      .orderBy(...inOrder)
      .for("update");
    const from = rows.findIndex((row) => row.id === id);
    const to = direction === "up" ? from - 1 : from + 1;
    if (from === -1 || !rows[to]) return;
    [rows[from], rows[to]] = [rows[to], rows[from]!];
    for (const [position, row] of rows.entries()) {
      if (row.position === position) continue;
      await tx.update(shippingMethods).set({ position }).where(eq(shippingMethods.id, row.id));
    }
  });
}

/** Deletes a Shipping Method. Orders that used it keep its name and price. */
export async function deleteShippingMethod(id: string) {
  if (!isUuid(id)) return;
  await getDb().delete(shippingMethods).where(eq(shippingMethods.id, id));
}
