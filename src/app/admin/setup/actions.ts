"use server";

import { redirect } from "next/navigation";
import { setSessionCookie } from "@/auth/session";
import { setUpMerchant } from "@/auth/setup";
import { checkSetupForm, readSetupForm, type SetupFormErrors } from "@/auth/setup-input";
import { getSignInMode } from "@/auth/sign-in";

/** What was typed, except for the passwords, which aren't sent back. */
export type SetupFormState = { email: string; errors: SetupFormErrors };

export async function submitSetup(
  _previous: SetupFormState | null,
  formData: FormData,
): Promise<SetupFormState> {
  if ((await getSignInMode()) !== "setup") redirect("/admin/sign-in");
  const values = readSetupForm(formData);
  const { email } = values;
  const errors = checkSetupForm(values);
  if (Object.keys(errors).length > 0) return { email, errors };

  const session = await setUpMerchant(values);
  if (!session) redirect("/admin/sign-in"); // Someone else did it a moment ago.
  await setSessionCookie(session);
  redirect("/admin/products");
}
