"use client";

import { unstable_rethrow } from "next/navigation";
import { useState, useTransition } from "react";
import styles from "../../admin.module.css";
import { Field } from "../field";
import { finishRestore, startUpload, uploadRestoreChunk } from "./actions";

/** Vercel refuses a request of more than 4.5MB. */
const CHUNK_BYTES = 3 * 1024 * 1024;

export function RestoreForm() {
  const [error, setError] = useState<string>();
  const [progress, setProgress] = useState("");
  const [pending, startTransition] = useTransition();

  function restore(file: File | undefined) {
    if (!file) return setError("צריך לבחור קובץ גיבוי.");
    setError(undefined);
    setProgress("מעלה את הקובץ…");
    startTransition(async () => {
      try {
        const restoreId = await startUpload();
        for (let start = 0; start < file.size; start += CHUNK_BYTES) {
          const formData = new FormData();
          formData.set("chunk", file.slice(start, start + CHUNK_BYTES));
          await uploadRestoreChunk(restoreId, start / CHUNK_BYTES, formData);
          const done = Math.min(100, Math.round(((start + CHUNK_BYTES) / file.size) * 100));
          setProgress(`מעלה את הקובץ… ${done}%`);
        }
        setProgress("מייבא את הנתונים. לא לסגור את העמוד.");
        const result = await finishRestore(restoreId);
        if (result) setError(result.error);
      } catch (error) {
        unstable_rethrow(error); // The way to the next page, when it worked.
        setError("החיבור לשרת נקטע. כדאי לרענן את העמוד, ואם החנות עדיין ריקה, לנסות שוב.");
      }
      setProgress("");
    });
  }

  return (
    <form
      noValidate
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        const file = new FormData(event.currentTarget).get("file");
        restore(file instanceof File && file.size > 0 ? file : undefined);
      }}
    >
      <Field label="קובץ גיבוי" hint="קובץ שהורד מהעמוד הזה, עם הסיומת ‎.kolbo" error={error}>
        {(props) => <input {...props} name="file" type="file" disabled={pending} />}
      </Field>
      <button className={styles.primary} disabled={pending}>
        ייבוא הגיבוי
      </button>
      <p role="status" className={styles.hint}>
        {progress}
      </p>
    </form>
  );
}
