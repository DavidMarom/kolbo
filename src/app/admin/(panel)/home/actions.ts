"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { parseHomeSections, type HomeErrors } from "@/store/home-sections";
import { findStoreSettings, updateHomeSections } from "@/store/settings";

export type HomeFormState = { errors: HomeErrors };

export async function saveHome(
  _previous: HomeFormState | null,
  formData: FormData,
): Promise<HomeFormState> {
  await requireMerchant();
  const { theme, bannerEnabled, bannerImageId } = await findStoreSettings();
  const { sections, errors } = parseHomeSections(formData.get("sections"), {
    theme,
    hasBanner: bannerEnabled && bannerImageId !== null,
  });
  if (errors) return { errors };
  await updateHomeSections(sections);
  revalidatePath("/");
  redirect("/admin/home?saved=1");
}
