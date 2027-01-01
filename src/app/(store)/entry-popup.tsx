"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";
import styles from "./entry-popup.module.css";

const STORAGE_KEY = "kolbo-entry-popup";

type Props = { title: string | null; text: string | null };

/**
 * The Entry Pop-up. It opens on the first page that the Customer enters, once in each visit (a browser
 * tab), and again if the Merchant changes what it says. It never interrupts the checkout.
 */
export function EntryPopup({ title, text }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const dismissed = useRef<string>(undefined);
  const inCheckout = usePathname().startsWith("/checkout");
  const content = JSON.stringify([title, text]);

  useEffect(() => {
    if (inCheckout || dismissed.current === content || readDismissed() === content) return;
    if (!dialog.current || dialog.current.open) return;
    dialog.current.showModal();
    // Otherwise the close button gets the focus, and a frame around it that nobody asked for.
    dialog.current.focus();
  }, [inCheckout, content]);

  const close = () => dialog.current?.close();
  return (
    <dialog
      ref={dialog}
      className={styles.popup}
      tabIndex={-1}
      aria-labelledby={title ? "entry-popup-title" : undefined}
      aria-label={title ? undefined : "הודעה מהחנות"}
      onClose={() => {
        dismissed.current = content;
        saveDismissed(content);
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className={styles.body}>
        <button type="button" className={styles.close} aria-label="סגירה" onClick={close}>
          <svg
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.6"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6L6 18" />
          </svg>
        </button>
        {title && <h2 id="entry-popup-title">{title}</h2>}
        {text && <p>{text}</p>}
        <button type="button" className={styles.continue} onClick={close}>
          המשך לחנות
        </button>
      </div>
    </dialog>
  );
}

// A browser that blocks storage throws here. The pop-up then shows again on each full page load.
function readDismissed(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

function saveDismissed(content: string) {
  try {
    sessionStorage.setItem(STORAGE_KEY, content);
  } catch {}
}
