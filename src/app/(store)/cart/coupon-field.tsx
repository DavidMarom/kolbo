"use client";

import { useActionState, useEffect, useId, useRef } from "react";
import type { CartCoupon } from "@/coupons/coupons";
import { applyCouponAction, removeCouponAction } from "./actions";
import styles from "./cart.module.css";

/** Where the Customer types the code of a Coupon, or sees the one that they already gave. */
export function CouponField({ coupon }: { coupon: CartCoupon | null }) {
  const id = useId();
  const [state, apply, pending] = useActionState(applyCouponAction, null);
  const box = useRef<HTMLDivElement>(null);
  const code = coupon?.code;
  const lastCode = useRef(code);
  // The button that had the focus is gone, so move the focus to what took its place.
  useEffect(() => {
    if (lastCode.current !== code) box.current?.focus();
    lastCode.current = code;
  }, [code]);

  return (
    <div ref={box} tabIndex={-1} role="group" aria-label="קופון" className={styles.coupon}>
      {coupon ? (
        <form action={removeCouponAction}>
          <p>
            קופון: <strong><bdi>{coupon.code}</bdi></strong>
          </p>
          <button className={styles.remove}>הסרת הקופון</button>
          {coupon.problem && (
            <p role="alert" className={styles.error}>
              {coupon.problem} הסכום הוא בלי ההנחה.
            </p>
          )}
        </form>
      ) : (
        <form action={apply}>
          <label htmlFor={id}>קוד קופון</label>
          <input
            id={id}
            name="coupon"
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            // The key applies the text again after React clears the form.
            key={state?.code}
            defaultValue={state?.code}
            aria-invalid={!!state}
            aria-describedby={state ? `${id}-error` : undefined}
          />
          <button className={styles.applyCoupon} aria-disabled={pending}>
            הפעלה
          </button>
          {state && (
            <p id={`${id}-error`} role="alert" className={styles.error}>
              {state.problem}
            </p>
          )}
        </form>
      )}
    </div>
  );
}
