import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { listStoreContent } from "@/backup/restore";
import styles from "../../admin.module.css";
import { RestoreForm } from "./restore-form";

export const metadata: Metadata = { title: "גיבוי" };

// For the Server Actions too. The longest that Vercel's free plan allows.
export const maxDuration = 300;

export default async function BackupPage({ searchParams }: PageProps<"/admin/backup">) {
  await requireMerchant();
  const [{ restored }, content] = await Promise.all([searchParams, listStoreContent()]);

  return (
    <>
      <div className={styles.titleRow}>
        <h1>גיבוי</h1>
      </div>
      {restored && (
        <p role="status" className={styles.notice}>
          הגיבוי יובא, וכל הנתונים שלו נמצאים עכשיו בחנות.
        </p>
      )}
      <div className={styles.wideForm}>
        <section className={styles.panel}>
          <h2>ייצוא</h2>
          <p>
            קובץ אחד עם כל מה שיש בחנות: מוצרים, תמונות, קטגוריות, משלוחים, הזמנות, תשלומים והגדרות.
          </p>
          <p>
            <strong>הקובץ כולל פרטים אישיים של לקוחות</strong>, ולכן כדאי לשמור אותו במקום בטוח ולא
            לשתף אותו.
          </p>
          {/* Not a Link, which would fetch the file in advance. */}
          <a href="/admin/backup/download" className={styles.primary}>
            הורדת גיבוי
          </a>
        </section>
        <section className={styles.panel}>
          <h2>ייבוא</h2>
          {content.length > 0 ? (
            <p>
              אפשר לייבא גיבוי רק לחנות חדשה, כדי ששום דבר לא יימחק בטעות. בחנות הזו כבר יש{" "}
              {new Intl.ListFormat("he").format(content)}.
            </p>
          ) : (
            <>
              <p>
                ממלא את החנות החדשה בכל מה שבקובץ. ההגדרות שבקובץ יחליפו את ההגדרות של החנות הזו.
              </p>
              <p>
                הסיסמה לניהול החנות והחיבור לטרנזילה לא נמצאים בקובץ. מגדירים אותם בחנות החדשה.
              </p>
              <RestoreForm />
            </>
          )}
        </section>
      </div>
    </>
  );
}
