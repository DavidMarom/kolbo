"use client";

import { useActionState } from "react";
import type { PaymentFormValues } from "@/payments/settings-input";
import styles from "../../admin.module.css";
import { Field } from "../field";
import { type PaymentFormState, savePaymentSettings } from "./actions";

type Props = {
  initialValues: PaymentFormValues;
  /** Whether a secret is saved. The secret itself never gets here. */
  hasSecret: boolean;
};

export function PaymentForm({ initialValues, hasSecret }: Props) {
  const [state, submit, pending] = useActionState<PaymentFormState | null, FormData>(
    savePaymentSettings,
    null,
  );
  const values = state?.values ?? initialValues;
  const errors = state?.errors;
  // Kept as typed: codes, which a phone or a browser shouldn't correct or remember.
  const code = {
    dir: "ltr",
    autoComplete: "off",
    autoCapitalize: "none",
    spellCheck: false,
  } as const;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={styles.form}>
      {errors && (
        <p role="alert" className={styles.error}>
          הפרטים לא נשמרו. יש לתקן את השדות המסומנים.
        </p>
      )}
      <Field
        label="שם המסוף"
        hint="השם שאיתו נכנסים לאתר הניהול של טרנזילה."
        error={errors?.terminal}
      >
        {(props) => <input {...props} {...code} name="terminal" defaultValue={values.terminal} />}
      </Field>
      <Field
        label="מפתח API (App Key)"
        hint="מקבלים אותו מהתמיכה של טרנזילה, יחד עם המפתח הסודי, כשמצטרפים לשירות ה-API."
        error={errors?.appKey}
      >
        {(props) => <input {...props} {...code} name="appKey" defaultValue={values.appKey} />}
      </Field>
      <Field
        label="מפתח סודי (Secret)"
        hint={
          hasSecret
            ? "יש מפתח סודי שמור, ומטעמי אבטחה הוא לא מוצג. כדי להשאיר אותו, משאירים את השדה ריק."
            : "אחרי השמירה הוא לא יוצג שוב."
        }
        error={errors?.secret}
      >
        {(props) => (
          // new-password: the browser would fill in the password of the Admin Panel otherwise.
          <input {...props} {...code} name="secret" type="password" autoComplete="new-password" />
        )}
      </Field>
      <button className={styles.primary} disabled={pending}>
        {pending ? "שומר…" : "שמירת הפרטים"}
      </button>
    </form>
  );
}
