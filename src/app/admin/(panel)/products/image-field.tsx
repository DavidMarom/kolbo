"use client";

import Image from "next/image";
import { useEffect, useId, useRef, useState } from "react";
import styles from "../../admin.module.css";
import { shrinkImage } from "./shrink-image";

/** The image the Merchant picked: undefined keeps the saved one, null removes it. */
export type PickedImage = File | null | undefined;

/** For the SaveButton: what was done to the saved image, if anything. */
export function describeImage(picked: PickedImage, savedUrl: string | undefined) {
  if (picked) return [picked.name, picked.size, picked.lastModified];
  return picked === null && savedUrl ? "removed" : undefined;
}

type Texts = { label: string; title: string; add: string; edit: string; hint?: string };

const PRODUCT_IMAGE: Texts = {
  label: "תמונה (לא חובה)",
  title: "תמונת המוצר",
  add: "הוספת תמונה",
  edit: "עריכת התמונה",
};

type Props = {
  /** What the field and its dialog say, when the image isn't a Product's. */
  texts?: Texts;
  savedUrl: string | undefined;
  picked: PickedImage;
  onPick: (image: PickedImage) => void;
  /** Whether a picked file is still being prepared. The form can't be saved until it's ready. */
  busy: boolean;
  onBusy: (busy: boolean) => void;
  error: string | undefined;
};

/** The image itself is the button that opens a dialog for replacing or removing it. */
export function ImageField({
  texts = PRODUCT_IMAGE,
  savedUrl,
  picked,
  onPick,
  busy,
  onBusy,
  error,
}: Props) {
  const id = useId();
  const dialog = useRef<HTMLDialogElement>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const [unreadable, setUnreadable] = useState(false);
  const pickedUrl = useObjectUrl(picked);
  const url = picked === undefined ? savedUrl : pickedUrl;
  const changed = picked === null ? !!savedUrl : !!picked;
  const describedBy = [
    texts.hint && `${id}-hint`,
    changed && `${id}-changed`,
    error && `${id}-error`,
  ]
    .filter(Boolean)
    .join(" ");
  const close = () => dialog.current?.close();

  async function pick(input: HTMLInputElement) {
    const file = input.files?.[0];
    // The form sends the prepared image instead of this file. Clearing it lets the Merchant pick the
    // same file again.
    input.value = "";
    if (!file) return;
    onBusy(true);
    try {
      const image = await shrinkImage(file);
      setUnreadable(!image);
      if (!image) return;
      onPick(image);
      close();
    } finally {
      onBusy(false);
    }
  }

  return (
    <div className={styles.field}>
      <strong>{texts.label}</strong>
      <button
        type="button"
        className={styles.imageButton}
        aria-label={url ? texts.edit : texts.add}
        aria-haspopup="dialog"
        aria-describedby={describedBy || undefined}
        onClick={() => dialog.current?.showModal()}
      >
        {url ? <Image src={url} alt="" fill unoptimized /> : texts.add}
        <span className={styles.pencil}>
          <PencilIcon />
        </span>
      </button>
      {texts.hint && (
        <p id={`${id}-hint`} className={styles.hint}>
          {texts.hint}
        </p>
      )}
      {changed && (
        <p id={`${id}-changed`} className={styles.hint}>
          <strong>השינוי יופיע בחנות אחרי השמירה.</strong>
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
          <h2 id={`${id}-title`}>{texts.title}</h2>
          {url ? (
            <div className={styles.imagePreview}>
              <Image src={url} alt={texts.title} fill unoptimized />
            </div>
          ) : (
            <p>עדיין אין תמונה.</p>
          )}
          <p className={styles.hint}>JPG, PNG או WebP. תמונה גדולה תוקטן אוטומטית.</p>
          {unreadable && (
            <p role="alert" className={styles.fieldError}>
              לא הצלחנו לקרוא את הקובץ. אפשר להעלות JPG, PNG או WebP.
            </p>
          )}
          <input
            ref={fileInput}
            type="file"
            hidden
            accept="image/jpeg,image/png,image/webp"
            onChange={(event) => pick(event.currentTarget)}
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
                  setUnreadable(false);
                  onPick(null);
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

/** An address for showing a file that hasn't been uploaded yet. */
function useObjectUrl(file: PickedImage): string | undefined {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!file) return;
    const created = URL.createObjectURL(file);
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the address must be released too.
    setUrl(created);
    return () => {
      URL.revokeObjectURL(created);
      setUrl(undefined);
    };
  }, [file]);
  return url;
}
