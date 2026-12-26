"use client";

import { useActionState } from "react";
import type { ShippingMethodFormValues } from "@/checkout/shipping-input";
import styles from "../../admin.module.css";
import { Field } from "../field";
import type { ShippingMethodFormState } from "./actions";

type Props = {
  action: (
    previous: ShippingMethodFormState | null,
    formData: FormData,
  ) => Promise<ShippingMethodFormState>;
  /** The saved Shipping Method, when editing one. */
  initialValues?: ShippingMethodFormValues;
};

export function ShippingMethodForm({ action, initialValues }: Props) {
  const [state, submit, pending] = useActionState(action, null);
  const values = state?.values ?? initialValues;
  const errors = state?.errors;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={styles.form}>
      {errors && (
        <p role="alert" className={styles.error}>
          שיטת המשלוח לא נשמרה. יש לתקן את השדות המסומנים.
        </p>
      )}
      <Field
        label="שם"
        hint="כך הלקוחות יראו אותה, למשל: שליח עד הבית, או איסוף עצמי מהרצל 1, חיפה."
        error={errors?.name}
      >
        {(props) => <input {...props} name="name" defaultValue={values?.name} required />}
      </Field>
      <Field label="מחיר בשקלים" hint="0 אם זה בחינם." error={errors?.price}>
        {(props) => (
          <input
            {...props}
            name="price"
            inputMode="decimal"
            dir="ltr"
            defaultValue={values?.price}
            required
          />
        )}
      </Field>
      <Field
        label="חינם בקנייה מעל (לא חובה)"
        hint="סכום המוצרים בשקלים, בלי המשלוח. אם השדה ריק, המחיר קבוע."
        error={errors?.freeAbove}
      >
        {(props) => (
          <input
            {...props}
            name="freeAbove"
            inputMode="decimal"
            dir="ltr"
            defaultValue={values?.freeAbove}
          />
        )}
      </Field>
      {/* The key applies the choice again after React clears the form. */}
      <label key={String(values?.isSelfPickup)} className={styles.checkbox}>
        <input type="checkbox" name="isSelfPickup" defaultChecked={values?.isSelfPickup} />
        איסוף עצמי, בלי כתובת למשלוח
      </label>
      <button className={styles.primary} disabled={pending}>
        {pending ? "שומר…" : "שמירת שיטת המשלוח"}
      </button>
    </form>
  );
}
