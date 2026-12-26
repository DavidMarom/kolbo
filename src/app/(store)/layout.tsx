import "@fontsource-variable/assistant";
import "@fontsource-variable/frank-ruhl-libre";
import Link from "next/link";
import { getCart } from "@/cart/cookie";
import { NavLink } from "./nav-link";
import { getCategories } from "./products/category-nav";
import styles from "./store.module.css";

/** The frame of the storefront. */
export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const [{ itemCount }, categories] = await Promise.all([getCart(), getCategories()]);
  return (
    <div className={styles.store}>
      <header className={styles.header}>
        <Link href="/" className={styles.name}>
          כלבו
        </Link>
        <nav aria-label="ראשי">
          <NavLink href="/products">כל המוצרים</NavLink>
          {categories.map(({ id, name, slug }) => (
            <NavLink key={id} href={`/categories/${slug}`} className={styles.category}>
              {name}
            </NavLink>
          ))}
          <Link href="/cart" className={styles.cart}>
            <CartIcon />
            <span>
              <span className={styles.cartWord}>עגלת קניות</span>
              {itemCount > 0 && ` (${itemCount})`}
            </span>
          </Link>
        </nav>
      </header>
      {children}
      <footer className={styles.footer}>
        <p>כלבו</p>
      </footer>
    </div>
  );
}

function CartIcon() {
  return (
    <svg
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M5 8h14l-1.2 12H6.2z" />
      <path d="M9 10V6.5a3 3 0 0 1 6 0V10" />
    </svg>
  );
}
