import type { Metadata } from "next";
import Link from "next/link";
import { listMerchants } from "@/auth/merchants";
import { requireMerchant } from "@/auth/session";
import styles from "../../admin.module.css";
import { PasswordForm } from "./password-form";

export const metadata: Metadata = { title: "מנהלים" };

export default async function MerchantsPage({ searchParams }: PageProps<"/admin/merchants">) {
  const me = await requireMerchant();
  const [{ added, deleted, password }, merchants] = await Promise.all([
    searchParams,
    listMerchants(),
  ]);
  const addedMerchant = merchants.find(({ id }) => id === added);

  return (
    <>
      <div className={styles.titleRow}>
        <h1>מנהלים</h1>
        <Link href="/admin/merchants/new" className={styles.primary}>
          הוספת מנהל
        </Link>
      </div>
      {addedMerchant && (
        <p role="status" className={styles.notice}>
          <bdi>{addedMerchant.email}</bdi> נוסף למנהלים. נכנסים בכתובת <bdi>/admin</bdi>, עם המייל
          והסיסמה שנבחרה.
        </p>
      )}
      {deleted && (
        <p role="status" className={styles.notice}>
          המנהל נמחק.
        </p>
      )}
      {password && (
        <p role="status" className={styles.notice}>
          הסיסמה הוחלפה. בשאר המכשירים צריך להיכנס שוב, עם הסיסמה החדשה.
        </p>
      )}
      <p>לכל המנהלים יש גישה מלאה לניהול החנות, כולל הוספה ומחיקה של מנהלים אחרים.</p>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">כתובת מייל</th>
              <th scope="col">פעולות</th>
            </tr>
          </thead>
          <tbody>
            {merchants.map(({ id, email, isFromEnv, canSignIn }) => (
              <tr key={id}>
                <td>
                  <bdi>{email}</bdi>
                  {!canSignIn && (
                    <p className={styles.hint}>
                      אין סיסמה, ולכן אי אפשר להיכנס. כדי לבחור סיסמה, מוסיפים את הכתובת שוב.
                    </p>
                  )}
                </td>
                <td>
                  {id === me.id ? (
                    "זה החשבון שלך"
                  ) : isFromEnv ? (
                    <>
                      מוגדר בשרת (<bdi>ADMIN_EMAIL</bdi>), ואי אפשר למחוק אותו מכאן
                    </>
                  ) : (
                    <Link
                      className={styles.dangerLink}
                      href={`/admin/merchants/${id}/delete`}
                      aria-label={`מחיקה: ${email}`}
                    >
                      מחיקה
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <h2>החלפת הסיסמה שלך</h2>
      <PasswordForm key={`${password}`} email={me.email} />
    </>
  );
}
