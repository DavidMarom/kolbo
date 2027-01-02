"use client";

import { useActionState } from "react";
import styles from "../../admin.module.css";
import { startUpdate } from "./actions";

export function UpdateForm({ version }: { version: string }) {
  const [state, submit, pending] = useActionState(startUpdate, null);
  return (
    <form action={submit} className={styles.form}>
      {state && !pending && (
        <div role="alert" className={styles.error}>
          <p>{state.error}</p>
          {state.conflicts && (
            <>
              <p>
                שום דבר לא עודכן. מי שעשה את השינויים צריך למזג את הגרסה החדשה בעצמו עם git. אלה
                הקבצים שהשתנו גם בחנות וגם בגרסה החדשה:
              </p>
              <ul>
                {state.conflicts.map((path) => (
                  <li key={path}>
                    <bdi dir="ltr">{path}</bdi>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      )}
      <input type="hidden" name="version" value={version} />
      <button className={styles.primary} disabled={pending}>
        {pending ? "מעדכן…" : `עדכון לגרסה ${version}`}
      </button>
    </form>
  );
}
