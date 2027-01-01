import { formatPrice } from "@/catalog/price";
import styles from "./checkout.module.css";

export type SummaryLine = {
  id: string;
  productName: string;
  /** Empty for a default Variant. */
  variantName: string;
  quantity: number;
  /** What an Add-on's discount took off the line. */
  discount: number;
  lineTotal: number;
};

type Props = {
  lines: SummaryLine[];
  linesTotal: number;
  /** Undefined when there is none. */
  coupon: { code: string; discount: number } | undefined;
  /** Undefined until the Customer chooses a Shipping Method. */
  shipping: { name: string; price: number } | undefined;
};

/** What is being bought and what it costs. */
export function OrderSummary({ lines, linesTotal, coupon, shipping }: Props) {
  return (
    <>
      <ul className={styles.lines}>
        {lines.map(({ id, productName, variantName, quantity, discount, lineTotal }) => (
          <li key={id}>
            <span>
              {productName}
              {variantName && `, ${variantName}`}
              <span className={styles.hint}>כמות: {quantity}</span>
              {discount > 0 && (
                <span className={styles.hint}>
                  כולל הנחה על מוצר נלווה: {formatPrice(discount)}
                </span>
              )}
            </span>
            <span>{formatPrice(lineTotal)}</span>
          </li>
        ))}
      </ul>
      <dl className={styles.totals} aria-live="polite" aria-atomic="true">
        <div>
          <dt>מוצרים</dt>
          <dd>{formatPrice(linesTotal)}</dd>
        </div>
        {coupon && (
          <div>
            <dt>
              קופון <bdi>{coupon.code}</bdi>
            </dt>
            <dd>{formatPrice(-coupon.discount)}</dd>
          </div>
        )}
        <div>
          <dt>{shipping ? shipping.name : "משלוח"}</dt>
          <dd>
            {!shipping ? "לפי הבחירה" : shipping.price === 0 ? "חינם" : formatPrice(shipping.price)}
          </dd>
        </div>
        <div className={styles.grandTotal}>
          <dt>{shipping ? "סה״כ" : "סה״כ לפני משלוח"}</dt>
          <dd>{formatPrice(linesTotal - (coupon?.discount ?? 0) + (shipping?.price ?? 0))}</dd>
        </div>
      </dl>
    </>
  );
}
