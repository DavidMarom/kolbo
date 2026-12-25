"use client";

import { useActionState, useId, type ReactNode } from "react";
import styles from "../../../admin.module.css";
import { addProduct } from "./actions";

export function ProductForm() {
  const [state, action, pending] = useActionState(addProduct, null);
  const { values, errors } = state ?? {};

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={action} noValidate className={styles.form}>
      {errors && (
        <p role="alert" className={styles.error}>
          המוצר לא נשמר. יש לתקן את השדות המסומנים.
        </p>
      )}
      <Field label="שם המוצר" error={errors?.name}>
        {(props) => <input {...props} name="name" defaultValue={values?.name} required />}
      </Field>
      <Field label="תיאור" error={errors?.description}>
        {(props) => (
          <textarea {...props} name="description" rows={5} defaultValue={values?.description} />
        )}
      </Field>
      <Field label="מחיר בשקלים, כולל מע״מ" error={errors?.price}>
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
        label="מחיר לפני הנחה (לא חובה)"
        hint="יופיע בחנות עם קו חוצה, ליד המחיר."
        error={errors?.compareAtPrice}
      >
        {(props) => (
          <input
            {...props}
            name="compareAtPrice"
            inputMode="decimal"
            dir="ltr"
            defaultValue={values?.compareAtPrice}
          />
        )}
      </Field>
      <Field
        label="כתובת המוצר בחנות (לא חובה)"
        hint="למשל חולצה-כחולה. אם השדה ריק, הכתובת נוצרת משם המוצר."
        error={errors?.slug}
      >
        {(props) => <input {...props} name="slug" defaultValue={values?.slug} />}
      </Field>
      <label className={styles.checkbox}>
        <input
          key={String(values?.outOfStock)}
          type="checkbox"
          name="outOfStock"
          defaultChecked={values?.outOfStock}
        />
        אזל מהמלאי
      </label>
      <button className={styles.primary} disabled={pending}>
        {pending ? "שומר…" : "שמירת המוצר"}
      </button>
    </form>
  );
}

type ControlProps = { id: string; "aria-invalid": boolean; "aria-describedby": string | undefined };

function Field(props: {
  label: string;
  hint?: string;
  error: string | undefined;
  children: (props: ControlProps) => ReactNode;
}) {
  const id = useId();
  const { label, hint, error, children } = props;
  const describedBy = [hint && `${id}-hint`, error && `${id}-error`].filter(Boolean).join(" ");
  return (
    <div className={styles.field}>
      <label htmlFor={id}>{label}</label>
      {children({ id, "aria-invalid": !!error, "aria-describedby": describedBy || undefined })}
      {hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {hint}
        </p>
      )}
      {error && (
        <p id={`${id}-error`} className={styles.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}
