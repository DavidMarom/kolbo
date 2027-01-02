"use client";

import Link from "next/link";
import { useActionState, useEffect, useId, useRef, useState } from "react";
import { formatPrice } from "@/catalog/price";
import type { CheckoutFormValues } from "@/checkout/checkout-input";
import { shippingPrice } from "@/checkout/shipping-price";
import type { CartCoupon } from "@/coupons/coupons";
import { checkoutAction } from "./actions";
import styles from "./checkout.module.css";
import { Field } from "./field";
import { OrderSummary, type SummaryLine } from "./order-summary";

type ShippingMethod = {
  id: string;
  name: string;
  price: number;
  freeAbove: number | null;
  isSelfPickup: boolean;
};

type Props = {
  lines: SummaryLine[];
  linesTotal: number;
  coupon: CartCoupon | null;
  /** Whether something in the Cart is Out of Stock, and so isn't in `lines`. */
  hasOutOfStock: boolean;
  /** Whether there is less of something than the Customer wanted. */
  hasLowered: boolean;
  shippingMethods: ShippingMethod[];
  /** What the Customer filled in before, when they come back to change it. */
  initialValues: CheckoutFormValues | undefined;
};

export function CheckoutForm(props: Props) {
  const { lines, linesTotal, coupon, hasOutOfStock, hasLowered, shippingMethods, initialValues } =
    props;
  const cartTotal = linesTotal - (coupon?.discount ?? 0);
  const [state, submit, pending] = useActionState(checkoutAction, null);
  const values = state?.values ?? initialValues;
  const errors = state?.errors;
  const hasErrors = !!errors && Object.keys(errors).length > 0;

  const [chosenId, setChosenId] = useState(
    initialValues?.shippingMethodId ??
      (shippingMethods.length === 1 ? shippingMethods[0]!.id : undefined),
  );
  const chosen = shippingMethods.find(({ id }) => id === chosenId);

  // The button is at the end of a long form, so go to the first thing that needs fixing.
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (!state) return;
    form.current
      ?.querySelector<HTMLElement>(
        '[data-focus-first], input[aria-invalid="true"], textarea[aria-invalid="true"], [aria-invalid="true"] input',
      )
      ?.focus();
  }, [state]);

  const shippingId = useId();
  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form ref={form} action={submit} noValidate className={styles.layout}>
      <input type="hidden" name="cartTotal" value={cartTotal} />
      <div className={styles.fields}>
        {state?.cartChanged && (
          <p role="alert" tabIndex={-1} data-focus-first className={styles.error}>
            העגלה או המחירים השתנו בינתיים. כדאי לבדוק את הסיכום המעודכן ולהמשיך שוב.
          </p>
        )}
        {state?.usedCoupon && (
          <p role="alert" tabIndex={-1} data-focus-first className={styles.error}>
            כבר הייתה הזמנה עם הקופון <bdi>{state.usedCoupon}</bdi> ומספר הטלפון הזה, ואפשר להשתמש בו
            פעם אחת בלבד. הקופון הוסר. כדאי לבדוק את הסיכום המעודכן ולהמשיך שוב.
          </p>
        )}
        {hasErrors && (
          <p role="alert" className={styles.error}>
            יש לתקן את השדות המסומנים.
          </p>
        )}

        {/* The key applies the choice again after React clears the form. */}
        <fieldset
          key={state?.values.shippingMethodId}
          role="radiogroup"
          aria-invalid={!!errors?.shippingMethodId}
          aria-describedby={errors?.shippingMethodId && `${shippingId}-error`}
        >
          <legend>איך לקבל את ההזמנה</legend>
          {shippingMethods.map((method) => (
            <label key={method.id} className={styles.method}>
              <input
                type="radio"
                name="shippingMethodId"
                value={method.id}
                defaultChecked={method.id === chosenId}
                onChange={() => setChosenId(method.id)}
              />
              <span>
                {method.name}
                {method.freeAbove !== null && shippingPrice(method, cartTotal) > 0 && (
                  <span className={styles.hint}>
                    חינם בקנייה מעל {formatPrice(method.freeAbove)}
                  </span>
                )}
              </span>
              <span>{formatShipping(shippingPrice(method, cartTotal))}</span>
            </label>
          ))}
          {errors?.shippingMethodId && (
            <p id={`${shippingId}-error`} className={styles.fieldError}>
              {errors.shippingMethodId}
            </p>
          )}
        </fieldset>

        <fieldset>
          <legend>פרטים ליצירת קשר</legend>
          <Field label="שם מלא" error={errors?.name}>
            {(field) => (
              <input
                {...field}
                name="name"
                defaultValue={values?.name}
                autoComplete="name"
                required
              />
            )}
          </Field>
          <Field label="טלפון" error={errors?.phone}>
            {(field) => (
              <input
                {...field}
                name="phone"
                type="tel"
                dir="ltr"
                defaultValue={values?.phone}
                autoComplete="tel"
                required
              />
            )}
          </Field>
          <Field label="מייל" error={errors?.email}>
            {(field) => (
              <input
                {...field}
                name="email"
                type="email"
                dir="ltr"
                defaultValue={values?.email}
                autoComplete="email"
                required
              />
            )}
          </Field>
        </fieldset>

        {/* Hidden and not removed, so that what was typed stays if the Customer switches back. */}
        <fieldset hidden={!chosen || chosen.isSelfPickup}>
          <legend>כתובת למשלוח</legend>
          <Field label="עיר או יישוב" error={errors?.city}>
            {(field) => (
              <input
                {...field}
                name="city"
                defaultValue={values?.city}
                autoComplete="address-level2"
                required
              />
            )}
          </Field>
          <Field label="רחוב ומספר בית" error={errors?.street}>
            {(field) => (
              <input
                {...field}
                name="street"
                defaultValue={values?.street}
                autoComplete="address-line1"
                required
              />
            )}
          </Field>
          <Field label="דירה, קומה, כניסה (לא חובה)" error={errors?.addressDetails}>
            {(field) => (
              <input
                {...field}
                name="addressDetails"
                defaultValue={values?.addressDetails}
                autoComplete="address-line2"
              />
            )}
          </Field>
          <Field label="מיקוד (לא חובה)" error={errors?.postalCode}>
            {(field) => (
              <input
                {...field}
                name="postalCode"
                inputMode="numeric"
                dir="ltr"
                defaultValue={values?.postalCode}
                autoComplete="postal-code"
              />
            )}
          </Field>
        </fieldset>

        <fieldset>
          <legend>פרטים נוספים</legend>
          <Field
            label="ת.ז. או ח.פ. (לא חובה)"
            hint="יופיע על החשבונית או הקבלה."
            error={errors?.taxId}
          >
            {(field) => (
              <input
                {...field}
                name="taxId"
                inputMode="numeric"
                dir="ltr"
                defaultValue={values?.taxId}
                autoComplete="off"
              />
            )}
          </Field>
          <Field label="הערה להזמנה (לא חובה)" error={errors?.note}>
            {(field) => <textarea {...field} name="note" rows={3} defaultValue={values?.note} />}
          </Field>
        </fieldset>
      </div>

      <section className={styles.summary} aria-labelledby={`${shippingId}-summary`}>
        <h2 id={`${shippingId}-summary`}>מה בהזמנה</h2>
        <OrderSummary
          lines={lines}
          linesTotal={linesTotal}
          coupon={coupon?.id ? coupon : undefined}
          shipping={chosen && { name: chosen.name, price: shippingPrice(chosen, cartTotal) }}
        />
        {coupon?.problem && (
          <p className={styles.fieldError}>
            הקופון <bdi>{coupon.code}</bdi> לא נכלל בהזמנה. {coupon.problem}
          </p>
        )}
        {hasLowered && (
          <p className={styles.hint}>חלק מהכמויות עודכנו, כי אין במלאי מספיק יחידות.</p>
        )}
        {hasOutOfStock && <p className={styles.hint}>מוצרים שאזלו מהמלאי לא נכללים בהזמנה.</p>}
        <p>
          <Link href="/cart">שינוי העגלה</Link>
        </p>
        <button className={styles.primary} disabled={pending}>
          {pending ? "שומר…" : "המשך לסיכום"}
        </button>
        <p className={styles.hint}>בשלב הזה אין חיוב.</p>
      </section>
    </form>
  );
}

const formatShipping = (price: number) => (price === 0 ? "חינם" : formatPrice(price));
