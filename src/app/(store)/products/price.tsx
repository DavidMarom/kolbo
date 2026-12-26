import { formatPrice } from "@/catalog/price";
import store from "../store.module.css";
import styles from "./products.module.css";

type Props = {
  variant: { price: number; compareAtPrice: number | null; outOfStock: boolean };
  /** Says that this is the lowest of several prices. */
  from?: boolean;
};

/** The price of a Variant, with its Compare-at Price crossed out and its Out of Stock state. */
export function Price({ variant, from = false }: Props) {
  // Next to "from", it would look like every Variant is on sale.
  const hasSale = !from && variant.compareAtPrice !== null;
  return (
    <p className={styles.price}>
      {from && <span>החל מ־</span>}
      {hasSale && <span className={store.visuallyHidden}>מחיר נוכחי: </span>}
      <strong>{formatPrice(variant.price)}</strong>
      {hasSale && (
        <>
          <span className={store.visuallyHidden}>מחיר קודם: </span>
          <del>{formatPrice(variant.compareAtPrice!)}</del>
        </>
      )}
      {hasSale && (
        // Only the catalog Theme shows it.
        <span className={styles.saving}>
          חיסכון של {formatPrice(variant.compareAtPrice! - variant.price)}
        </span>
      )}
      {variant.outOfStock && <span className={styles.outOfStock}>אזל מהמלאי</span>}
    </p>
  );
}

/** A mark on the image of a Product on sale. Only the colorful Theme shows it. */
export function SaleBadge() {
  return (
    <span className={styles.saleBadge} aria-hidden="true">
      מבצע
    </span>
  );
}
