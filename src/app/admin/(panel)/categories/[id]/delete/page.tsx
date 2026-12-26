import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { findCategory } from "@/catalog/categories";
import styles from "../../../../admin.module.css";
import { removeCategory } from "../../actions";

export const metadata: Metadata = { title: "מחיקת קטגוריה" };

export default async function DeleteCategoryPage({
  params,
}: PageProps<"/admin/categories/[id]/delete">) {
  await requireMerchant();
  const category = await findCategory((await params).id);
  if (!category) notFound();

  return (
    <>
      <h1>מחיקת קטגוריה</h1>
      <p>למחוק את &quot;{category.name}&quot;? המוצרים שבקטגוריה יישארו בחנות.</p>
      <form action={removeCategory.bind(null, category.id)} className={styles.actions}>
        <button className={styles.danger}>מחיקת הקטגוריה</button>
        <Link href="/admin/categories" className={styles.secondary}>
          ביטול
        </Link>
      </form>
    </>
  );
}
