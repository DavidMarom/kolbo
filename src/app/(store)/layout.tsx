import "@fontsource-variable/assistant";
import "@fontsource-variable/frank-ruhl-libre";
import "@fontsource-variable/rubik";
import "@fontsource/ibm-plex-sans-hebrew/400.css";
import "@fontsource/ibm-plex-sans-hebrew/500.css";
import "@fontsource/ibm-plex-sans-hebrew/600.css";
import "@fontsource/ibm-plex-sans-hebrew/700.css";
import type { Metadata } from "next";
import Link from "next/link";
import { getCart } from "@/cart/cookie";
import { imageUrl } from "@/catalog/images";
import { getStore } from "@/store/settings";
import { colorVariables } from "@/store/themes";
import { AnnouncementBar } from "./announcement-bar";
import { EntryPopup } from "./entry-popup";
import { NavLink } from "./nav-link";
import { getCategories } from "./products/category-nav";
import styles from "./store.module.css";

export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getStore();
  return { title: { default: name, template: `%s | ${name}` } };
}

/** The frame of the storefront. */
export default async function StoreLayout({ children }: LayoutProps<"/">) {
  const [{ itemCount }, categories, store] = await Promise.all([
    getCart(),
    getCategories(),
    getStore(),
  ]);
  const { name, logoImageId, theme, themeColors, supportPhone, supportEmail, terms } = store;
  const { popupEnabled, popupTitle, popupText } = store;
  const { announcementEnabled, announcementText, announcementLink, announcementColor } = store;
  return (
    <div className={styles.store} data-theme={theme} style={colorVariables(theme, themeColors)}>
      {announcementEnabled && announcementText && (
        <AnnouncementBar
          text={announcementText}
          link={announcementLink}
          color={announcementColor}
        />
      )}
      <header className={styles.header}>
        <Link href="/" className={styles.name}>
          {logoImageId ? (
            // The size of a logo isn't known here, and next/image needs it.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={imageUrl(logoImageId)} alt={name} className={styles.logo} />
          ) : (
            name
          )}
        </Link>
        <nav aria-label="ראשי">
          {/* The catalog Theme has these links next to the Products instead. */}
          {(theme !== "catalog" || categories.length === 0) && (
            <NavLink href="/products">כל המוצרים</NavLink>
          )}
          {theme !== "catalog" &&
            categories.map(({ id, name, slug }) => (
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
        <div>
          <p>{name}</p>
          {terms && <Link href="/terms">תנאי שימוש</Link>}
          {(supportPhone || supportEmail) && (
            <address>
              <span>שירות לקוחות:</span>
              {supportPhone && (
                <a href={`tel:${supportPhone.replace(/[^\d+*]/g, "")}`} dir="ltr">
                  {supportPhone}
                </a>
              )}
              {supportEmail && (
                <a href={`mailto:${supportEmail}`} dir="ltr">
                  {supportEmail}
                </a>
              )}
            </address>
          )}
        </div>
      </footer>
      {popupEnabled && <EntryPopup title={popupTitle} text={popupText} />}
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
