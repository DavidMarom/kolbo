import type { Metadata } from "next";
import Link from "next/link";
import styles from "../admin.module.css";
import { signOutAction } from "./actions";

export const metadata: Metadata = { title: "ניהול החנות" };

/** The frame of the Admin Panel. Each page calls requireMerchant() itself. */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <>
      <header className={styles.header}>
        <nav aria-label="ניהול החנות">
          <Link href="/admin/orders">הזמנות</Link>
          <Link href="/admin/products">מוצרים</Link>
          <Link href="/admin/categories">קטגוריות</Link>
          <Link href="/admin/shipping">משלוחים</Link>
          <Link href="/admin/settings">הגדרות</Link>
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
