"use server";

import { redirect } from "next/navigation";
import { signOut } from "@/auth/session";

export async function signOutAction() {
  await signOut();
  redirect("/admin/sign-in");
}
