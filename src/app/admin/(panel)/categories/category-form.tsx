"use client";

import { useActionState } from "react";
import type { CategoryFormValues } from "@/catalog/category-input";
import styles from "../../admin.module.css";
import { CheckboxList } from "../checkbox-list";
import { Field } from "../field";
import type { CategoryFormState } from "./actions";

type Props = {
  action: (previous: CategoryFormState | null, formData: FormData) => Promise<CategoryFormState>;
  /** The saved Category, when editing one. */
  initialValues?: CategoryFormValues;
  products: { id: string; name: string }[];
};

export function CategoryForm({ action, initialValues, products }: Props) {
  const [state, submit, pending] = useActionState(action, null);
  const values = state?.values ?? initialValues;
  const errors = state?.errors;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={styles.form}>
      {errors && (
        <p role="alert" className={styles.error}>
          הקטגוריה לא נשמרה. יש לתקן את השדות המסומנים.
        </p>
      )}
      <Field label="שם הקטגוריה" error={errors?.name}>
        {(props) => <input {...props} name="name" defaultValue={values?.name} required />}
      </Field>
      <Field
        label="כתובת הקטגוריה בחנות (לא חובה)"
        hint={
          initialValues
            ? "אחרי שינוי הכתובת, קישורים ישנים לקטגוריה יפסיקו לעבוד."
            : "למשל חולצות-קיץ. אם השדה ריק, הכתובת נוצרת משם הקטגוריה."
        }
        error={errors?.slug}
      >
        {(props) => <input {...props} name="slug" defaultValue={values?.slug} />}
      </Field>
      <CheckboxList
        legend="המוצרים בקטגוריה"
        name="productIds"
        items={products}
        selected={values?.productIds ?? []}
        empty="עדיין אין מוצרים בחנות."
      />
      <button className={styles.primary} disabled={pending}>
        {pending ? "שומר…" : "שמירת הקטגוריה"}
      </button>
    </form>
  );
}
