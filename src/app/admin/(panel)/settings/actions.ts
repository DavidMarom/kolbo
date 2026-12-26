"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { parseImage } from "@/catalog/image-input";
import { updateStoreSettings } from "@/store/settings";
import {
  parseSettings,
  readSettingsForm,
  type SettingsFormErrors,
  type SettingsFormValues,
} from "@/store/settings-input";

export type SettingsFormState = { values: SettingsFormValues; errors: SettingsFormErrors };

export async function saveSettings(
  _previous: SettingsFormState | null,
  formData: FormData,
): Promise<SettingsFormState> {
  await requireMerchant();
  const values = readSettingsForm(formData);
  const { input, errors } = parseSettings(values);
  const { image: logo, error: logoError } = await parseImage(formData);
  if (errors || logoError) {
    return { values, errors: { ...errors, ...(logoError && { logo: logoError }) } };
  }
  await updateStoreSettings(input, logo);
  // The header, the footer and the Theme are on every page of the storefront.
  revalidatePath("/", "layout");
  redirect("/admin/settings?saved=1");
}
