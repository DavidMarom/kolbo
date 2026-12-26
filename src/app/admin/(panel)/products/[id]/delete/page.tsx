import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { findProduct } from "@/catalog/products";
import styles from "../../../../admin.module.css";
import { removeProduct } from "../../actions";

export const metadata: Metadata = { title: "מחיקת מוצר" };

export default async function DeleteProductPage({
  params,
}: PageProps<"/admin/products/[id]/delete">) {
  await requireMerchant();
  const product = await findProduct((await params).id);
  if (!product) notFound();

  return (
    <>
      <h1>מחיקת מוצר</h1>
      <p>
        למחוק את &quot;{product.name}&quot;? המוצר, הווריאנטים והתמונות שלו יימחקו מהחנות, ואי אפשר
        לשחזר אותם.
      </p>
      <form action={removeProduct.bind(null, product.id)} className={styles.actions}>
        <button className={styles.danger}>מחיקת המוצר</button>
        <Link href="/admin/products" className={styles.secondary}>
          ביטול
        </Link>
      </form>
    </>
  );
}
