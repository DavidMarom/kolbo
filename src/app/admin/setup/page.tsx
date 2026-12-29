import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { logSetupCode } from "@/auth/setup";
import { getSignInMode } from "@/auth/sign-in";
import styles from "../admin.module.css";
import { KolboLogo } from "../kolbo-logo";
import { SetupForm } from "./setup-form";

export const metadata: Metadata = { title: "הגדרת הכניסה לניהול החנות" };

/** The first visit to the Admin Panel of a Store whose env has no ADMIN_EMAIL and ADMIN_PASSWORD. */
export default async function SetupPage() {
  await connection(); // Otherwise `next build` would make the page once, with no database.
  if ((await getSignInMode()) !== "setup") redirect("/admin/sign-in");
  await logSetupCode();
  return (
    <main className={styles.narrow}>
      <KolboLogo large />
      <h1>הגדרת הכניסה לניהול החנות</h1>
      <p>
        בוחרים כאן את כתובת המייל והסיסמה שאיתן נכנסים לניהול החנות. זה קורה פעם אחת בלבד.
      </p>
      <SetupForm />
    </main>
  );
}
