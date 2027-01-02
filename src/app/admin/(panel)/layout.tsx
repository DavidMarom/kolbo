import type { Metadata } from "next";
import Link from "next/link";
import styles from "../admin.module.css";
import { KolboLogo } from "../kolbo-logo";
import { signOutAction } from "./actions";
import { NavLink } from "./nav-link";

export const metadata: Metadata = { title: "ניהול החנות" };

/** The frame of the Admin Panel. Each page calls requireMerchant() itself. */
export default function PanelLayout({ children }: LayoutProps<"/admin">) {
  return (
    <div className={styles.shell}>
      <header className={styles.header}>
        <Link href="/admin" className={styles.logoLink}>
          <KolboLogo />
        </Link>
        <nav aria-label="ניהול החנות" className={styles.nav}>
          <div className={styles.navGroup}>
            <NavLink href="/admin">מה קורה היום</NavLink>
            <NavLink href="/admin/orders">הזמנות</NavLink>
          </div>
          <div className={styles.navGroup}>
            <NavLink href="/admin/products">מוצרים</NavLink>
            <NavLink href="/admin/categories">קטגוריות</NavLink>
            <NavLink href="/admin/coupons">קופונים</NavLink>
          </div>
          <div className={styles.navGroup}>
            <NavLink href="/admin/home">עמוד הבית</NavLink>
            <NavLink href="/admin/shipping">משלוחים</NavLink>
            <NavLink href="/admin/payment">תשלום</NavLink>
            <NavLink href="/admin/settings">הגדרות</NavLink>
            <NavLink href="/admin/merchants">מנהלים</NavLink>
            <NavLink href="/admin/backup">גיבוי</NavLink>
            <NavLink href="/admin/update">עדכון גרסה</NavLink>
          </div>
          <div className={styles.navGroup}>
            <Link href="/products" prefetch={false} className={styles.navLink}>
              מעבר לחנות
            </Link>
          </div>
        </nav>
        <form action={signOutAction}>
          <button className={styles.secondary}>יציאה</button>
        </form>
      </header>
      <main>{children}</main>
    </div>
  );
}
