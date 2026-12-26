import Link from "next/link";
import { listCategories } from "@/catalog/categories";
import styles from "./products.module.css";

/** Links to every Category, and to all Products. Shows nothing if there are no Categories. */
export async function CategoryNav({ currentId }: { currentId?: string }) {
  const categories = await listCategories();
  if (categories.length === 0) return null;
  return (
    <nav aria-label="קטגוריות">
      <ul className={styles.categories}>
        <li>
          <Link href="/products" aria-current={currentId === undefined ? "page" : undefined}>
            כל המוצרים
          </Link>
        </li>
        {categories.map(({ id, name, slug }) => (
          <li key={id}>
            <Link href={`/categories/${slug}`} aria-current={id === currentId ? "page" : undefined}>
              {name}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
