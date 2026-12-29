"use server";

import { redirect } from "next/navigation";
import { setSessionCookie } from "@/auth/session";
import { setUpMerchant } from "@/auth/setup";
import { checkSetupForm, readSetupForm, type SetupFormErrors } from "@/auth/setup-input";
import { getSignInMode } from "@/auth/sign-in";

/** What was typed, except for the passwords, which aren't sent back. */
export type SetupFormState = { code: string; email: string; errors: SetupFormErrors };

export async function submitSetup(
  _previous: SetupFormState | null,
  formData: FormData,
): Promise<SetupFormState> {
  if ((await getSignInMode()) !== "setup") redirect("/admin/sign-in");
  const values = readSetupForm(formData);
  const { code, email } = values;
  const errors = checkSetupForm(values);
  if (Object.keys(errors).length > 0) return { code, email, errors };

  const session = await setUpMerchant(values);
  if (!session) {
    return { code, email, errors: { code: "הקוד לא נכון. צריך להעתיק את הקוד האחרון מהלוג." } };
  }
  await setSessionCookie(session);
  redirect("/admin/products");
}
