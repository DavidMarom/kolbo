import type { Metadata } from "next";
import styles from "../admin.module.css";
import { submitSignIn } from "./actions";

export const metadata: Metadata = { title: "כניסה לניהול החנות" };

export default async function SignInPage({ searchParams }: PageProps<"/admin/sign-in">) {
  const { status } = await searchParams;
  return (
    <main className={styles.narrow}>
      <h1>כניסה לניהול החנות</h1>
      {status === "unknown" && (
        <p role="alert" className={styles.error}>
          הכתובת הזו לא מוגדרת ככתובת של מנהל החנות.
        </p>
      )}
      <form action={submitSignIn} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor="email">כתובת מייל</label>
          <input id="email" name="email" type="email" dir="ltr" autoComplete="email" required />
        </div>
        <button className={styles.primary}>כניסה</button>
      </form>
    </main>
  );
}
