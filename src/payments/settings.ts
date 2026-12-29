import { eq } from "drizzle-orm";
import { getDb } from "@/db";
import { tranzilaSettings } from "@/db/schema";
import type { PaymentInput } from "./settings-input";
import { readTranzilaEnv, type TranzilaConfig } from "./tranzila";

/** The connection to Tranzila, and where it was set. */
export type TranzilaConnection = TranzilaConfig & { source: "admin" | "env" };

/**
 * What the Merchant saved in the Admin Panel, or else the env variables. The three values are always
 * taken from the same place, because the keys belong to the terminal. The saved ones come first, so
 * that a change in the Admin Panel always takes effect. Undefined while payment is off.
 */
export async function findTranzilaConnection(): Promise<TranzilaConnection | undefined> {
  const [saved] = await getDb()
    .select({
      terminal: tranzilaSettings.terminal,
      appKey: tranzilaSettings.appKey,
      secret: tranzilaSettings.secret,
    })
    .from(tranzilaSettings);
  if (saved) return { ...saved, source: "admin" };
  const env = readTranzilaEnv();
  return env && { ...env, source: "env" };
}

/**
 * Saves the connection. With no secret it keeps the saved one, but only for the same app key.
 * Returns false, and saves nothing, if there is no such secret.
 */
export async function saveTranzilaSettings({ secret, ...input }: PaymentInput): Promise<boolean> {
  const db = getDb();
  if (secret) {
    const values = { ...input, secret };
    await db
      .insert(tranzilaSettings)
      .values(values)
      .onConflictDoUpdate({ target: tranzilaSettings.id, set: { ...values, updatedAt: new Date() } });
    return true;
  }
  const updated = await db
    .update(tranzilaSettings)
    .set(input)
    .where(eq(tranzilaSettings.appKey, input.appKey))
    .returning({ id: tranzilaSettings.id });
  return updated.length > 0;
}

export async function deleteTranzilaSettings() {
  await getDb().delete(tranzilaSettings);
}
