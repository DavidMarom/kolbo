import { formatPrice } from "@/catalog/price";
import styles from "./products.module.css";

type Props = {
  variant: { price: number; compareAtPrice: number | null; outOfStock: boolean };
  /** Says that this is the lowest of several prices. */
  from?: boolean;
};

/** The price of a Variant, with its Compare-at Price crossed out and its Out of Stock state. */
export function Price({ variant, from = false }: Props) {
  return (
    <p className={styles.price}>
      {from && <span>החל מ־</span>}
      {/* Next to "from", it would look like every Variant is on sale. */}
      {!from && variant.compareAtPrice !== null && (
        <>
          <span className={styles.visuallyHidden}>מחיר קודם: </span>
          <del>{formatPrice(variant.compareAtPrice)}</del>{" "}
          <span className={styles.visuallyHidden}>מחיר נוכחי: </span>
        </>
      )}
      <strong>{formatPrice(variant.price)}</strong>
      {variant.outOfStock && <span className={styles.outOfStock}>אזל מהמלאי</span>}
    </p>
  );
}
