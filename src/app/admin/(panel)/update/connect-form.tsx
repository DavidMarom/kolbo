"use client";

import styles from "../../admin.module.css";
import { Field } from "../field";
import { SaveButton, useSave } from "../save-button";
import { type ConnectState, saveGitHubToken } from "./actions";

export function ConnectForm() {
  const { state, submit, save } = useSave<ConnectState, FormData>(saveGitHubToken);
  return (
    <form action={submit} noValidate className={styles.form}>
      <Field label="המפתח מ-GitHub" hint="אחרי השמירה הוא לא יוצג שוב." error={state?.error}>
        {(props) => (
          // new-password: the browser would fill in the password of the Admin Panel otherwise.
          <input {...props} name="token" type="password" dir="ltr" autoComplete="new-password" />
        )}
      </Field>
      <SaveButton save={save}>חיבור ל-GitHub</SaveButton>
    </form>
  );
}
