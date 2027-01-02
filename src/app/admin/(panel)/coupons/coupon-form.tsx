"use client";

import { useActionState } from "react";
import type { CouponFormValues } from "@/coupons/coupon-input";
import styles from "../../admin.module.css";
import { Field } from "../field";
import type { CouponFormState } from "./actions";

type Props = {
  action: (previous: CouponFormState | null, formData: FormData) => Promise<CouponFormState>;
  /** The saved Coupon, when editing one. */
  initialValues?: CouponFormValues;
};

export function CouponForm({ action, initialValues }: Props) {
  const [state, submit, pending] = useActionState(action, null);
  const values = state?.values ?? initialValues;
  const errors = state?.errors;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={styles.form}>
      {errors && (
        <p role="alert" className={styles.error}>
          הקופון לא נשמר. יש לתקן את השדות המסומנים.
        </p>
      )}
      <Field
        label="קוד"
        hint="מה שהלקוחות מקלידים בעגלה, למשל WELCOME. אין הבדל בין אותיות גדולות לקטנות."
        error={errors?.code}
      >
        {(props) => (
          <input {...props} name="code" autoComplete="off" defaultValue={values?.code} required />
        )}
      </Field>
      <Field label="סוג ההנחה" error={undefined}>
        {(props) => (
          // The key applies the choice again after React clears the form.
          <select {...props} key={values?.kind} name="kind" defaultValue={values?.kind}>
            <option value="percent">אחוזים</option>
            <option value="amount">סכום בשקלים</option>
          </select>
        )}
      </Field>
      <Field
        label="גובה ההנחה"
        hint="באחוזים או בשקלים, לפי הסוג. ההנחה היא על סכום המוצרים, ולא על המשלוח."
        error={errors?.discount}
      >
        {(props) => (
          <input
            {...props}
            name="discount"
            inputMode="decimal"
            dir="ltr"
            defaultValue={values?.discount}
            required
          />
        )}
      </Field>
      <Field
        label="בתוקף עד (לא חובה)"
        hint="עד סוף היום הזה. אם השדה ריק, הקופון לא מסתיים."
        error={errors?.lastDay}
      >
        {(props) => (
          <input {...props} type="date" name="lastDay" defaultValue={values?.lastDay} />
        )}
      </Field>
      <Field
        label="מספר שימושים (לא חובה)"
        hint="בכמה הזמנות ששולמו אפשר להשתמש בו, מכל הלקוחות יחד. בכל מקרה, כל מספר טלפון יכול להשתמש בקופון פעם אחת."
        error={errors?.maxUses}
      >
        {(props) => (
          <input
            {...props}
            name="maxUses"
            inputMode="numeric"
            dir="ltr"
            defaultValue={values?.maxUses}
          />
        )}
      </Field>
      <button className={styles.primary} disabled={pending}>
        {pending ? "שומר…" : "שמירת הקופון"}
      </button>
    </form>
  );
}
