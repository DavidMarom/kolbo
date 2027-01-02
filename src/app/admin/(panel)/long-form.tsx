"use client";

import { useEffect, useRef, type ReactNode } from "react";
import styles from "../admin.module.css";

/** The fields of one subject in a long form. */
export function FormSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.formSection}>
      <h2>{title}</h2>
      {children}
    </div>
  );
}

/**
 * The end of a long form. It stays at the bottom of the screen, so that saving needs no scrolling.
 * After a failed save it says so, and the form moves to the first field to fix.
 */
export function SaveBar({
  errors,
  message,
  children,
}: {
  /** A new object after each failed save. */
  errors: object | undefined;
  message: string;
  children: ReactNode;
}) {
  const bar = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!errors) return;
    const field = bar.current
      ?.closest("form")
      ?.querySelector<HTMLElement>(`[aria-invalid="true"], .${styles.fieldError}`);
    field?.scrollIntoView({ block: "center" });
    field?.focus({ preventScroll: true });
  }, [errors]);

  return (
    <div ref={bar} className={styles.saveBar}>
      {children}
      {errors && (
        <p role="alert" className={styles.fieldError}>
          {message}
        </p>
      )}
    </div>
  );
}
