"use server";

import { redirect } from "next/navigation";
import { after } from "next/server";
import { setSessionCookie } from "@/auth/session";
import { requestSignInLink, signInWithToken } from "@/auth/sign-in";

export async function requestLink(formData: FormData) {
  const email = formData.get("email");
  if (typeof email === "string" && email.trim()) {
    // Runs after the response, so neither its content nor its timing shows who is a Merchant.
    after(async () => {
      try {
        await requestSignInLink(email);
      } catch (error) {
        console.error("Could not send a sign-in link:", error);
      }
    });
  }
  redirect("/admin/sign-in?status=sent");
}

export async function confirmSignIn(formData: FormData) {
  const token = formData.get("token");
  const session = typeof token === "string" ? await signInWithToken(token) : undefined;
  if (!session) redirect("/admin/sign-in?status=invalid");
  await setSessionCookie(session);
  redirect("/admin/products");
}
