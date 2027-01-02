import type { Metadata } from "next";
import Link from "next/link";
import { requireMerchant } from "@/auth/session";
import { listCategories } from "@/catalog/categories";
import styles from "../../admin.module.css";
import { reorderCategory } from "./actions";

export const metadata: Metadata = { title: "קטגוריות" };

export default async function AdminCategoriesPage({
  searchParams,
}: PageProps<"/admin/categories">) {
  await requireMerchant();
  const [{ added, updated, deleted }, categories] = await Promise.all([
    searchParams,
    listCategories(),
  ]);
  const saved = categories.find(({ id }) => id === (added ?? updated));

  return (
    <>
      <div className={styles.titleRow}>
        <h1>קטגוריות</h1>
        <Link href="/admin/categories/new" className={styles.primary}>
          הוספת קטגוריה
        </Link>
      </div>
      {saved && (
        <p role="status" className={styles.notice}>
          הקטגוריה &quot;{saved.name}&quot; {added ? "נוספה ומופיעה בחנות" : "עודכנה"}.{" "}
          <Link href={`/categories/${saved.slug}`}>לצפייה בחנות</Link>
        </p>
      )}
      {deleted && (
        <p role="status" className={styles.notice}>
          הקטגוריה נמחקה.
        </p>
      )}
      {categories.length === 0 ? (
        <p>עדיין אין קטגוריות. קטגוריה מקבצת מוצרים, כדי שיהיה קל למצוא אותם בחנות.</p>
      ) : (
        <>
          <p>הקטגוריות מופיעות בחנות בסדר הזה.</p>
          <div className={styles.scroll}>
            <table className={styles.table}>
              <thead>
                <tr>
                  <th scope="col">שם</th>
                  <th scope="col">מוצרים</th>
                  <th scope="col">סדר</th>
                  <th scope="col">פעולות</th>
                </tr>
              </thead>
              <tbody>
                {categories.map(({ id, name, slug, productCategories }, index) => (
                  <tr key={id}>
                    <td>
                      <Link href={`/admin/categories/${id}`}>{name}</Link>
                    </td>
                    <td>{productCategories.length}</td>
                    <td>
                      <form className={styles.actions}>
                        <button
                          formAction={reorderCategory.bind(null, id, "up")}
                          className={styles.secondary}
                          aria-label={`הזזה למעלה: ${name}`}
                          disabled={index === 0}
                        >
                          ↑
                        </button>
                        <button
                          formAction={reorderCategory.bind(null, id, "down")}
                          className={styles.secondary}
                          aria-label={`הזזה למטה: ${name}`}
                          disabled={index === categories.length - 1}
                        >
                          ↓
                        </button>
                      </form>
                    </td>
                    <td>
                      <div className={styles.actions}>
                        <Link href={`/admin/categories/${id}`} aria-label={`עריכה: ${name}`}>
                          עריכה
                        </Link>
                        <Link className={styles.dangerLink} href={`/admin/categories/${id}/delete`} aria-label={`מחיקה: ${name}`}>
                          מחיקה
                        </Link>
                        <Link href={`/categories/${slug}`} aria-label={`צפייה בחנות: ${name}`}>
                          צפייה בחנות
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </>
  );
}
