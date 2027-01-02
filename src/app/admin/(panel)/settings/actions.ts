"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { parseImage } from "@/catalog/image-input";
import { findStoreSettings, updateStoreSettings } from "@/store/settings";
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
  const banner = await parseImage(formData, "bannerImage", "removeBannerImage");
  const { image: bannerImage } = banner;
  let bannerError = banner.error;
  if (values.bannerEnabled && !bannerError && !bannerImage) {
    const hasImage = bannerImage === undefined && (await findStoreSettings()).bannerImageId;
    if (!hasImage) bannerError = "כדי להציג את הבאנר צריך להוסיף תמונה.";
  }
  if (errors || logoError || bannerError) {
    return {
      values,
      errors: {
        ...errors,
        ...(logoError && { logo: logoError }),
        ...(bannerError && { bannerImage: bannerError }),
      },
    };
  }
  await updateStoreSettings(input, logo, bannerImage);
  // The header, the footer and the Theme are on every page of the storefront.
  revalidatePath("/", "layout");
  redirect("/admin/settings?saved=1");
}
