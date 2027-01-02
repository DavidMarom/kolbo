"use server";

import { notFound, redirect } from "next/navigation";
import { addMerchant, changePassword, deleteMerchant } from "@/auth/merchants";
import { getSessionToken, requireMerchant } from "@/auth/session";
import {
  checkNewPassword,
  checkSetupForm,
  readSetupForm,
  type SetupFormErrors,
} from "@/auth/setup-input";

/** What was typed, except for the passwords, which aren't sent back. */
export type MerchantFormState = { email: string; errors: SetupFormErrors };

export async function saveNewMerchant(
  _previous: MerchantFormState | null,
  formData: FormData,
): Promise<MerchantFormState> {
  await requireMerchant();
  const values = readSetupForm(formData);
  const { email } = values;
  const errors = checkSetupForm(values);
  if (Object.keys(errors).length > 0) return { email, errors };

  const merchant = await addMerchant(values);
  if (!merchant) return { email, errors: { email: "כבר יש מנהל עם הכתובת הזו." } };
  redirect(`/admin/merchants?added=${merchant.id}`);
}

export async function removeMerchant(id: string) {
  const { id: askedBy } = await requireMerchant();
  if (!(await deleteMerchant(id, askedBy))) notFound();
  redirect("/admin/merchants?deleted=1");
}

export type PasswordFormState = {
  errors: { current?: string; password?: string; passwordAgain?: string };
};

export async function saveOwnPassword(
  _previous: PasswordFormState | null,
  formData: FormData,
): Promise<PasswordFormState> {
  const merchant = await requireMerchant();
  const { password, passwordAgain } = readSetupForm(formData);
  const errors = checkNewPassword({ password, passwordAgain });
  if (Object.keys(errors).length > 0) return { errors };

  const current = formData.get("current");
  const isChanged = await changePassword(merchant, {
    current: typeof current === "string" ? current : "",
    password,
    sessionToken: (await getSessionToken())!,
  });
  if (!isChanged) return { errors: { current: "הסיסמה הנוכחית לא נכונה." } };
  // A different address each time, so that the page starts the form over.
  redirect(`/admin/merchants?password=${Date.now()}`);
}
