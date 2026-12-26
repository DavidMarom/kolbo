"use server";

import { redirect } from "next/navigation";
import { setSessionCookie } from "@/auth/session";
import { signIn } from "@/auth/sign-in";

export async function submitSignIn(formData: FormData) {
  const email = formData.get("email");
  const password = formData.get("password");
  const session =
    typeof email === "string" && typeof password === "string"
      ? await signIn(email, password)
      : undefined;
  if (!session) redirect("/admin/sign-in?status=unknown");
  await setSessionCookie(session);
  redirect("/admin/products");
}
