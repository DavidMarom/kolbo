"use server";

import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import {
  connectGitHub,
  describeGitHubError,
  disconnectGitHub,
  findGitHubToken,
} from "@/updates/connection";
import { findStoreHost } from "@/updates/host";
import { listNewReleases } from "@/updates/releases";
import { updateStore } from "@/updates/update";
import { VERSION } from "@/updates/version";

export type ConnectState = { error: string };

export async function saveGitHubToken(
  _previous: ConnectState | null,
  formData: FormData,
): Promise<ConnectState> {
  await requireMerchant();
  const host = findStoreHost();
  if (host.kind !== "repository") redirect("/admin/update");
  const token = formData.get("token");
  const error = await connectGitHub(host.repository, typeof token === "string" ? token.trim() : "");
  if (error) return { error };
  redirect("/admin/update?connected=1");
}

export async function removeGitHubToken() {
  await requireMerchant();
  await disconnectGitHub();
  redirect("/admin/update");
}

export type UpdateState = { error: string; conflicts?: string[] };

export async function startUpdate(
  _previous: UpdateState | null,
  formData: FormData,
): Promise<UpdateState> {
  await requireMerchant();
  const host = findStoreHost();
  const token = await findGitHubToken();
  if (host.kind !== "repository" || !token) redirect("/admin/update");
  try {
    // Only a version that is really out, and the one that the Merchant read about.
    const releases = await listNewReleases(VERSION);
    const wanted = releases.find(({ version }) => version === formData.get("version"));
    if (!wanted) return { error: "הגרסה הזו כבר לא מוצעת. כדאי לרענן את העמוד." };
    const result = await updateStore({ ...host, token }, wanted.version);
    if (!result.done) {
      return result.conflicts
        ? { error: "הקוד של החנות הזו שונה, ועדכון היה מוחק שינויים.", conflicts: result.conflicts }
        : { error: "הקוד של החנות השתנה באותו רגע. שום דבר לא עודכן, ואפשר לנסות שוב." };
    }
  } catch (error) {
    console.error("The update failed:", error);
    return { error: `${describeGitHubError(error, host.repository)} שום דבר לא עודכן.` };
  }
  redirect("/admin/update");
}
