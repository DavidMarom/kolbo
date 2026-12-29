import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getSignInMode } from "@/auth/sign-in";
import styles from "../admin.module.css";
import { KolboLogo } from "../kolbo-logo";
import { submitSignIn } from "./actions";

export const metadata: Metadata = { title: "כניסה לניהול החנות" };

export default async function SignInPage({ searchParams }: PageProps<"/admin/sign-in">) {
  const { status } = await searchParams;
  const mode = await getSignInMode();
  if (mode === "setup") redirect("/admin/setup");
  return (
    <main className={styles.narrow}>
      <KolboLogo large />
      <h1>כניסה לניהול החנות</h1>
      {mode === "misconfigured" ? (
        <p role="alert" className={styles.error}>
          אי אפשר להיכנס עדיין. צריך להגדיר בשרת את <bdi>ADMIN_EMAIL</bdi> ואת{" "}
          <bdi>ADMIN_PASSWORD</bdi>, סיסמה של 12 תווים לפחות, או למחוק את שניהם.
        </p>
      ) : (
        status === "unknown" && (
          <p role="alert" className={styles.error}>
            כתובת המייל או הסיסמה לא נכונות.
          </p>
        )
      )}
      <form action={submitSignIn} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor="email">כתובת מייל</label>
          <input id="email" name="email" type="email" dir="ltr" autoComplete="email" required />
        </div>
        <div className={styles.field}>
          <label htmlFor="password">סיסמה</label>
          <input
            id="password"
            name="password"
            type="password"
            dir="ltr"
            autoComplete="current-password"
            required
          />
        </div>
        <button className={styles.primary}>כניסה</button>
      </form>
    </main>
  );
}
