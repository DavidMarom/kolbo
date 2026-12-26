"use client";

import { useActionState, useId, useState, type ReactNode } from "react";
import type { ProductFormValues } from "@/catalog/product-input";
import styles from "../../admin.module.css";
import type { ProductFormState } from "./actions";
import { ImageField, type PickedImage } from "./image-field";

type Props = {
  action: (previous: ProductFormState | null, formData: FormData) => Promise<ProductFormState>;
  /** The saved Product, when editing one. */
  initialValues?: ProductFormValues;
  savedImageUrl?: string;
};

export function ProductForm({ action, initialValues, savedImageUrl }: Props) {
  // Kept outside the form's own fields, which React clears after each attempt to save.
  const [image, setImage] = useState<PickedImage>();
  const [imageBusy, setImageBusy] = useState(false);
  const [state, submit, pending] = useActionState(
    (previous: ProductFormState | null, formData: FormData) => {
      if (image) formData.set("image", image);
      else if (image === null) formData.set("removeImage", "on");
      return action(previous, formData);
    },
    null,
  );
  const values = state?.values ?? initialValues;
  const errors = state?.errors;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={styles.form}>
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
      <ImageField
        savedUrl={savedImageUrl}
        picked={image}
        onPick={setImage}
        busy={imageBusy}
        onBusy={setImageBusy}
        error={errors?.image}
      />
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
        hint={
          initialValues
            ? "אחרי שינוי הכתובת, קישורים ישנים למוצר יפסיקו לעבוד."
            : "למשל חולצה-כחולה. אם השדה ריק, הכתובת נוצרת משם המוצר."
        }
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
      <button className={styles.primary} disabled={pending || imageBusy}>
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
