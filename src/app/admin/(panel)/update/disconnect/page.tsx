import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { findGitHubToken } from "@/updates/connection";
import styles from "../../../admin.module.css";
import { removeGitHubToken } from "../actions";

export const metadata: Metadata = { title: "ניתוק מ-GitHub" };

export default async function DisconnectGitHubPage() {
  await requireMerchant();
  if (!(await findGitHubToken())) redirect("/admin/update");

  return (
    <>
      <h1>ניתוק מ-GitHub</h1>
      <p>
        למחוק את המפתח ששמור בחנות? כדי לעדכן גרסה מכאן יהיה צריך ליצור מפתח חדש. כדי לבטל את המפתח
        עצמו מוחקים אותו גם{" "}
        <a
          href="https://github.com/settings/personal-access-tokens"
          target="_blank"
          rel="noreferrer"
        >
          ב-GitHub
        </a>
        .
      </p>
      <form action={removeGitHubToken} className={styles.actions}>
        <button className={styles.danger}>ניתוק</button>
        <Link href="/admin/update" className={styles.secondary}>
          ביטול
        </Link>
      </form>
    </>
  );
}
