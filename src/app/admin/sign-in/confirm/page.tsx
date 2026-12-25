import type { Metadata } from "next";
import styles from "../../admin.module.css";
import { confirmSignIn } from "../actions";

export const metadata: Metadata = {
  title: "כניסה לניהול החנות",
  // The address holds the sign-in token, so don't pass it on to other sites.
  referrer: "no-referrer",
};

/**
 * Opening the link only shows a button, and pressing it signs in. Mail scanners open links in
 * advance, and would otherwise use up the link before the Merchant gets to it.
 */
export default async function ConfirmSignInPage({
  searchParams,
}: PageProps<"/admin/sign-in/confirm">) {
  const { token } = await searchParams;
  return (
    <main className={styles.narrow}>
      <h1>כניסה לניהול החנות</h1>
      <form action={confirmSignIn} className={styles.form}>
        <input type="hidden" name="token" value={typeof token === "string" ? token : ""} />
        <button className={styles.primary}>כניסה</button>
      </form>
    </main>
  );
}
