"use server";

import { redirect } from "next/navigation";
import { setSessionCookie } from "@/auth/session";
import { signIn } from "@/auth/sign-in";

export async function submitSignIn(formData: FormData) {
  const email = formData.get("email");
  const session = typeof email === "string" ? await signIn(email) : undefined;
  if (!session) redirect("/admin/sign-in?status=unknown");
  await setSessionCookie(session);
  redirect("/admin/products");
}
