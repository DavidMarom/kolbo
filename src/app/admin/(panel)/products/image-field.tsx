"use client";

import Image from "next/image";
import { useEffect, useId, useState } from "react";
import styles from "../../admin.module.css";
import { shrinkImage } from "./shrink-image";

/** The image the Merchant picked: undefined keeps the saved one, null removes it. */
export type PickedImage = File | null | undefined;

export const IMAGE_TYPES = "image/jpeg,image/png,image/webp";
export const UNREADABLE_IMAGE = "לא הצלחנו לקרוא את הקובץ. אפשר להעלות JPG, PNG או WebP.";

type Props = {
  savedUrl: string | undefined;
  picked: PickedImage;
  onPick: (image: PickedImage) => void;
  /** Whether a picked file is still being prepared. The form can't be saved until it's ready. */
  busy: boolean;
  onBusy: (busy: boolean) => void;
  error: string | undefined;
};

export function ImageField({
  savedUrl,
  picked,
  onPick,
  busy,
  onBusy,
  error,
}: Props) {
  const id = useId();
  const { url, unreadable, pick, remove } = useImagePicker({ savedUrl, picked, onPick, onBusy });
  const message = unreadable ? UNREADABLE_IMAGE : error;

  return (
    <div className={styles.field}>
      <label htmlFor={id}>תמונה (לא חובה)</label>
      {url && (
        <div className={styles.imagePreview}>
          <Image src={url} alt="תמונת המוצר" fill unoptimized />
        </div>
      )}
      <input
        id={id}
        type="file"
        accept={IMAGE_TYPES}
        disabled={busy}
        aria-invalid={!!message}
        aria-describedby={message ? `${id}-hint ${id}-error` : `${id}-hint`}
        onChange={(event) => pick(event.currentTarget)}
      />
      <p id={`${id}-hint`} className={styles.hint}>
        {url ? "בחירת קובץ תחליף את התמונה." : "JPG, PNG או WebP. תמונה גדולה תוקטן אוטומטית."}
      </p>
      {message && (
        <p id={`${id}-error`} role="alert" className={styles.fieldError}>
          {message}
        </p>
      )}
      {url && (
        <button
          type="button"
          className={styles.secondary}
          disabled={busy}
          onClick={remove}
        >
          הסרת התמונה
        </button>
      )}
    </div>
  );
}

/** Picking, replacing and removing an image, for any field that shows one. */
export function useImagePicker({
  savedUrl,
  picked,
  onPick,
  onBusy,
}: Pick<Props, "savedUrl" | "picked" | "onPick" | "onBusy">) {
  const [unreadable, setUnreadable] = useState(false);
  const pickedUrl = useObjectUrl(picked);

  /** Returns whether an image was picked. */
  async function pick(input: HTMLInputElement): Promise<boolean> {
    const file = input.files?.[0];
    // The form sends the prepared image instead of this file. Clearing it lets the Merchant pick the
    // same file again.
    input.value = "";
    if (!file) return false;
    onBusy(true);
    try {
      const image = await shrinkImage(file);
      setUnreadable(!image);
      if (image) onPick(image);
      return !!image;
    } finally {
      onBusy(false);
    }
  }

  function remove() {
    setUnreadable(false);
    onPick(null);
  }

  return { url: picked === undefined ? savedUrl : pickedUrl, unreadable, pick, remove };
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
