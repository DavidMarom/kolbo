"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { BackupError } from "@/backup/format";
import { addRestoreChunk, restoreBackup, startRestore } from "@/backup/restore";
import { isUuid } from "@/db/uuid";

/** Returns the id that the parts of the file are sent with. */
export async function startUpload(): Promise<string> {
  await requireMerchant();
  return startRestore();
}

/** Takes one part of the file. */
export async function uploadRestoreChunk(restoreId: string, position: number, formData: FormData) {
  await requireMerchant();
  const chunk = formData.get("chunk");
  if (!isUuid(restoreId) || !Number.isInteger(position) || !(chunk instanceof File)) {
    throw new Error("Not a part of a Backup.");
  }
  await addRestoreChunk(restoreId, position, Buffer.from(await chunk.arrayBuffer()));
}

/** Restores the uploaded file. Returns what went wrong, or goes to the page that says it worked. */
export async function finishRestore(restoreId: string): Promise<{ error: string }> {
  await requireMerchant();
  if (!isUuid(restoreId)) throw new Error("Not the id of a Restore.");
  try {
    await restoreBackup(restoreId);
  } catch (error) {
    if (error instanceof BackupError) return { error: error.message };
    console.error("The Restore failed:", error);
    return { error: "הייבוא נכשל, ושום דבר בחנות לא השתנה. הסיבה כתובה ביומן של השרת." };
  }
  revalidatePath("/", "layout");
  redirect("/admin/backup?restored=1");
}
