"use client";

import Image from "next/image";
import { useId, useRef } from "react";
import styles from "../../admin.module.css";
import {
  IMAGE_TYPES,
  UNREADABLE_IMAGE,
  useImagePicker,
  type PickedImage,
} from "../products/image-field";

type Props = {
  savedUrl: string | undefined;
  picked: PickedImage;
  onPick: (image: PickedImage) => void;
  /** Whether a picked file is still being prepared. The form can't be saved until it's ready. */
  busy: boolean;
  onBusy: (busy: boolean) => void;
  error: string | undefined;
};

/** The logo itself is the button that opens a dialog for replacing or removing it. */
export function LogoField({ savedUrl, picked, onPick, busy, onBusy, error }: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const { url, unreadable, pick, remove } = useImagePicker({ savedUrl, picked, onPick, onBusy });
  const changed = picked === null ? !!savedUrl : !!picked;
  const close = () => dialog.current?.close();

  return (
    <div className={styles.field}>
      <strong>לוגו (לא חובה)</strong>
      <button
        type="button"
        className={styles.logoButton}
        aria-label={url ? "עריכת הלוגו" : "הוספת לוגו"}
        aria-haspopup="dialog"
        aria-describedby={error ? `${id}-hint ${id}-error` : `${id}-hint`}
        onClick={() => dialog.current?.showModal()}
      >
        {url ? <Image src={url} alt="" fill unoptimized /> : "הוספת לוגו"}
        <span className={styles.pencil}>
          <PencilIcon />
        </span>
      </button>
      <p id={`${id}-hint`} className={styles.hint}>
        יופיע בראש החנות במקום השם. כדאי להעלות לוגו בלי שוליים, על רקע לבן או שקוף.
      </p>
      {changed && (
        <p role="status" className={styles.hint}>
          <strong>השינוי בלוגו יופיע בחנות אחרי שמירת ההגדרות.</strong>
        </p>
      )}
      {error && (
        <p id={`${id}-error`} role="alert" className={styles.fieldError}>
          {error}
        </p>
      )}

      <dialog
        ref={dialog}
        className={styles.dialog}
        aria-labelledby={`${id}-title`}
        onClick={(event) => {
          if (event.target === event.currentTarget) close();
        }}
      >
        <div className={styles.dialogBody}>
          <h2 id={`${id}-title`}>הלוגו של החנות</h2>
          {url ? (
            <div className={styles.imagePreview}>
              <Image src={url} alt="הלוגו" fill unoptimized />
            </div>
          ) : (
            <p>עדיין אין לוגו.</p>
          )}
          <p className={styles.hint}>JPG, PNG או WebP. תמונה גדולה תוקטן אוטומטית.</p>
          {unreadable && (
            <p role="alert" className={styles.fieldError}>
              {UNREADABLE_IMAGE}
            </p>
          )}
          <input
            ref={fileInput}
            type="file"
            hidden
            accept={IMAGE_TYPES}
            onChange={async (event) => {
              if (await pick(event.currentTarget)) close();
            }}
          />
          <div className={styles.actions}>
            <button
              type="button"
              className={styles.primary}
              disabled={busy}
              onClick={() => fileInput.current?.click()}
            >
              {busy ? "מכין את התמונה…" : "העלאת תמונה חדשה"}
            </button>
            {url && (
              <button
                type="button"
                className={styles.danger}
                disabled={busy}
                onClick={() => {
                  remove();
                  close();
                }}
              >
                הסרת התמונה
              </button>
            )}
            <button type="button" className={styles.secondary} onClick={close}>
              ביטול
            </button>
          </div>
        </div>
      </dialog>
    </div>
  );
}

function PencilIcon() {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M17 3a2.83 2.83 0 0 1 4 4L7.5 20.5 2 22l1.5-5.5Z" />
      <path d="m15 5 4 4" />
    </svg>
  );
}
