"use client";

import styles from "../../admin.module.css";
import { Field } from "../field";
import { SaveButton, useSave } from "../save-button";
import { saveNewMerchant } from "./actions";
import { PasswordInput } from "./password-input";

export function MerchantForm() {
  const { state, submit, save } = useSave(saveNewMerchant);
  const errors = state?.errors;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={styles.form}>
      {errors && (
        <p role="alert" className={styles.error}>
          המנהל לא נוסף. יש לתקן את השדות המסומנים.
        </p>
      )}
      <Field label="כתובת מייל" error={errors?.email}>
        {(props) => (
          <input
            {...props}
            name="email"
            type="email"
            dir="ltr"
            autoComplete="off"
            defaultValue={state?.email}
            required
          />
        )}
      </Field>
      <Field
        label="סיסמה"
        hint="12 תווים לפחות. המערכת לא שולחת מייל, ולכן צריך למסור את הסיסמה למנהל החדש."
        error={errors?.password}
      >
        {(props) => <PasswordInput {...props} name="password" autoComplete="new-password" />}
      </Field>
      <Field label="הסיסמה שוב" error={errors?.passwordAgain}>
        {(props) => <PasswordInput {...props} name="passwordAgain" autoComplete="new-password" />}
      </Field>
      <SaveButton save={save}>הוספת המנהל</SaveButton>
    </form>
  );
}
