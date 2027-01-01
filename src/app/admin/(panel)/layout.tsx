import type { Metadata } from "next";
import Link from "next/link";
import styles from "../admin.module.css";
import { KolboLogo } from "../kolbo-logo";
import { signOutAction } from "./actions";

export const metadata: Metadata = { title: "ניהול החנות" };

/** The frame of the Admin Panel. Each page calls requireMerchant() itself. */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <header className={styles.header}>
        <Link href="/admin" className={styles.logoLink}>
          <KolboLogo />
        </Link>
        <nav aria-label="ניהול החנות">
          <Link href="/admin">מה קורה היום</Link>
          <Link href="/admin/orders">הזמנות</Link>
          <Link href="/admin/products">מוצרים</Link>
          <Link href="/admin/categories">קטגוריות</Link>
          <Link href="/admin/coupons">קופונים</Link>
          <Link href="/admin/shipping">משלוחים</Link>
          <Link href="/admin/payment">תשלום</Link>
          <Link href="/admin/settings">הגדרות</Link>
          <Link href="/admin/backup">גיבוי</Link>
          <Link href="/products" prefetch={false}>
            מעבר לחנות
          </Link>
        </nav>
        <form action={signOutAction}>
          <button className={styles.secondary}>יציאה</button>
        </form>
      </header>
      <main>{children}</main>
    </>
  );
}
