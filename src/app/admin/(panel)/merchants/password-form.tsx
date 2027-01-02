"use client";

import styles from "../../admin.module.css";
import { Field } from "../field";
import { SaveButton, useSave } from "../save-button";
import { saveOwnPassword } from "./actions";
import { PasswordInput } from "./password-input";

export function PasswordForm({ email }: { email: string }) {
  const { state, submit, save } = useSave(saveOwnPassword);
  const errors = state?.errors;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={styles.form}>
      {errors && (
        <p role="alert" className={styles.error}>
          הסיסמה לא הוחלפה. יש לתקן את השדות המסומנים.
        </p>
      )}
      {/* Tells the browser's password manager whose password this is. */}
      <input type="email" name="email" autoComplete="username" value={email} readOnly hidden />
      <Field label="הסיסמה הנוכחית" error={errors?.current}>
        {(props) => <PasswordInput {...props} name="current" autoComplete="current-password" />}
      </Field>
      <Field label="סיסמה חדשה" hint="12 תווים לפחות." error={errors?.password}>
        {(props) => <PasswordInput {...props} name="password" autoComplete="new-password" />}
      </Field>
      <Field label="הסיסמה החדשה שוב" error={errors?.passwordAgain}>
        {(props) => <PasswordInput {...props} name="passwordAgain" autoComplete="new-password" />}
      </Field>
      <SaveButton save={save}>החלפת הסיסמה</SaveButton>
    </form>
  );
}
