import { connection } from "next/server";
import { cache } from "react";
import { listCategories } from "@/catalog/categories";
import { getStore } from "@/store/settings";
import { NavLink } from "../nav-link";
import styles from "./products.module.css";

/** The Categories. The header and the page share one query. */
export const getCategories = cache(async () => {
  await connection(); // There is no database while the app is built.
  return listCategories();
});

/**
 * Links to every Category. The catalog Theme shows them beside the Products, and the others only on
 * a phone, because on wider screens they are in the header.
 */
export async function CategoryNav() {
  const [categories, { theme }] = await Promise.all([getCategories(), getStore()]);
  if (categories.length === 0) return null;
  return (
    <nav aria-label="קטגוריות" className={styles.categoryNav}>
      {theme === "catalog" && (
        <>
          <p aria-hidden="true">קטגוריות</p>
          <NavLink href="/products">כל המוצרים</NavLink>
        </>
      )}
      {categories.map(({ id, name, slug }) => (
        <NavLink key={id} href={`/categories/${slug}`}>
          {name}
        </NavLink>
      ))}
    </nav>
  );
}
