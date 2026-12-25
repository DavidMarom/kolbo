import type { Metadata } from "next";
import styles from "../admin.module.css";
import { requestLink } from "./actions";

export const metadata: Metadata = { title: "כניסה לניהול החנות" };

export default async function SignInPage({ searchParams }: PageProps<"/admin/sign-in">) {
  const { status } = await searchParams;
  return (
    <main className={styles.narrow}>
      <h1>כניסה לניהול החנות</h1>
      {status === "sent" && (
        <p role="status" className={styles.notice}>
          אם הכתובת רשומה בחנות, שלחנו אליה קישור כניסה. אם הוא לא הגיע תוך דקה, כדאי לבדוק בתיקיית
          הספאם או לבקש קישור חדש.
        </p>
      )}
      {status === "invalid" && (
        <p role="alert" className={styles.error}>
          הקישור כבר נוצל או שפג תוקפו. אפשר לבקש קישור חדש.
        </p>
      )}
      <form action={requestLink} className={styles.form}>
        <div className={styles.field}>
          <label htmlFor="email">כתובת מייל</label>
          <input id="email" name="email" type="email" dir="ltr" autoComplete="email" required />
        </div>
        <button className={styles.primary}>שליחת קישור כניסה</button>
      </form>
    </main>
  );
}
