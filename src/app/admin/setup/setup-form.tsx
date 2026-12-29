"use client";

import { useActionState } from "react";
import styles from "../admin.module.css";
import { Field } from "../(panel)/field";
import { submitSetup } from "./actions";

export function SetupForm() {
  const [state, submit, pending] = useActionState(submitSetup, null);
  const errors = state?.errors;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={styles.form}>
      {errors && (
        <p role="alert" className={styles.error}>
          הפרטים לא נשמרו. יש לתקן את השדות המסומנים.
        </p>
      )}
      <Field
        label="קוד הגדרה"
        hint="הקוד נכתב עכשיו בלוג של השרת, בשורה שמתחילה ב-Kolbo setup code. כך רק מי שהתקין את החנות יכול להגדיר אותה."
        error={errors?.code}
      >
        {(props) => (
          <input
            {...props}
            name="code"
            dir="ltr"
            autoComplete="off"
            defaultValue={state?.code}
            required
          />
        )}
      </Field>
      <Field label="כתובת מייל" error={errors?.email}>
        {(props) => (
          <input
            {...props}
            name="email"
            type="email"
            dir="ltr"
            autoComplete="username"
            defaultValue={state?.email}
            required
          />
        )}
      </Field>
      <Field label="סיסמה" hint="12 תווים לפחות." error={errors?.password}>
        {(props) => (
          <input
            {...props}
            name="password"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            required
          />
        )}
      </Field>
      <Field label="הסיסמה שוב" error={errors?.passwordAgain}>
        {(props) => (
          <input
            {...props}
            name="passwordAgain"
            type="password"
            dir="ltr"
            autoComplete="new-password"
            required
          />
        )}
      </Field>
      <button className={styles.primary} disabled={pending}>
        {pending ? "שומר…" : "שמירה וכניסה"}
      </button>
    </form>
  );
}
