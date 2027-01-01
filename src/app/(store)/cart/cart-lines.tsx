"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useEffect, useOptimistic, useRef, useState } from "react";
import type { Cart } from "@/cart/cart";
import { formatPrice } from "@/catalog/price";
import type { CartCoupon } from "@/coupons/coupons";
import { removeFromCartAction, setQuantityAction } from "./actions";
import styles from "./cart.module.css";
import { CouponField } from "./coupon-field";
import { QuantityField } from "./quantity-field";

type Line = Omit<Cart["lines"][number], "imageId"> & { imageUrl: string | undefined };

type Props = {
  lines: Line[];
  total: number;
  totalAfterCoupon: number;
  coupon: CartCoupon | null;
  canHaveCoupon: boolean;
};

export function CartLines({ lines, total, totalAfterCoupon, coupon, canHaveCoupon }: Props) {
  const [removed, setRemoved] = useState<{ name: string }>();
  const removedMessage = useRef<HTMLParagraphElement>(null);
  // The button that had the focus is gone, so move the focus to what says why.
  useEffect(() => {
    if (removed) removedMessage.current?.focus();
  }, [removed]);

  return (
    <>
      <p ref={removedMessage} tabIndex={-1} className={styles.removed}>
        {removed && `הוסר מהעגלה: ${removed.name}`}
      </p>
      {lines.length === 0 ? (
        <p>
          העגלה ריקה. <Link href="/products">לכל המוצרים</Link>
        </p>
      ) : (
        <div className={styles.layout}>
          <ul className={styles.lines}>
            {lines.map((line) => (
              <CartLineItem
                key={line.variantId}
                line={line}
                onRemoved={(name) => setRemoved({ name })}
              />
            ))}
          </ul>
          <div className={styles.summary}>
            {canHaveCoupon && <CouponField coupon={coupon} />}
            <div className={styles.total} aria-live="polite" aria-atomic="true">
              {coupon?.id && (
                <>
                  <p className={styles.beforeCoupon}>מוצרים: {formatPrice(total)}</p>
                  <p className={styles.beforeCoupon}>הנחת קופון: {formatPrice(coupon.discount)}</p>
                </>
              )}
              <p>
                סה״כ: <strong>{formatPrice(totalAfterCoupon)}</strong>
              </p>
              <p className={styles.hint}>
                לא כולל משלוח.
                {lines.some(({ outOfStock }) => outOfStock) && " מוצרים שאזלו לא נכללים בסכום."}
              </p>
            </div>
            {lines.some(({ outOfStock }) => !outOfStock) && (
              <Link href="/checkout" className={styles.checkout}>
                המשך לפרטים ומשלוח
              </Link>
            )}
          </div>
        </div>
      )}
    </>
  );
}

function CartLineItem({ line, onRemoved }: { line: Line; onRemoved: (name: string) => void }) {
  const {
    variantId,
    productName,
    productSlug,
    variantName,
    imageUrl,
    price,
    outOfStock,
    isLowered,
  } = line;
  const [quantity, setQuantity] = useOptimistic(line.quantity);
  // Until the server answers, the discount is the one of the last quantity.
  const discount = Math.min(line.discount, price * quantity);
  const name = variantName ? `${productName}, ${variantName}` : productName;
  return (
    <li className={styles.line}>
      <div className={styles.image}>
        {/* No alt text, because the Product's name is right next to it. */}
        {imageUrl && <Image src={imageUrl} alt="" fill unoptimized />}
      </div>
      <div className={styles.details}>
        <h2>
          <Link href={`/products/${productSlug}`}>{productName}</Link>
        </h2>
        {variantName && <p>{variantName}</p>}
        <p>מחיר ליחידה: {formatPrice(price)}</p>
        {discount > 0 && (
          <p className={styles.discount}>
            הנחה על מוצר נלווה: {formatPrice(discount)}
            {line.discountedQuantity < line.quantity &&
              ` (על ${line.discountedQuantity} מתוך ${line.quantity})`}
          </p>
        )}
      </div>
      <div className={styles.controls}>
        {outOfStock ? (
          <p className={styles.error}>אזל מהמלאי</p>
        ) : (
          <>
            <QuantityField
              itemName={name}
              quantity={quantity}
              max={line.maxQuantity}
              onChange={(next) =>
                startTransition(async () => {
                  setQuantity(next);
                  await setQuantityAction(variantId, next);
                })
              }
            />
            <strong>{formatPrice(price * quantity - discount)}</strong>
            {isLowered && <p className={styles.error}>הכמות עודכנה, כי אין במלאי מספיק יחידות.</p>}
          </>
        )}
        <button
          type="button"
          className={styles.remove}
          aria-label={`הסרה: ${name}`}
          onClick={() =>
            startTransition(async () => {
              await removeFromCartAction(variantId);
              startTransition(() => onRemoved(name));
            })
          }
        >
          הסרה
        </button>
      </div>
    </li>
  );
}
