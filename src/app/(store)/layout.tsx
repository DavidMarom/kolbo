import Link from "next/link";
import { getCart } from "@/cart/cookie";
import styles from "./store.module.css";

/** The frame of the storefront. */
export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const { itemCount } = await getCart();
  return (
    <>
      <header className={styles.header}>
        <nav aria-label="ראשי">
          <Link href="/products">מוצרים</Link>
          <Link href="/cart">עגלת קניות{itemCount > 0 && ` (${itemCount})`}</Link>
        </nav>
      </header>
      {children}
    </>
  );
}
