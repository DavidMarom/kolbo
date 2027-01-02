"use client";

import { useEffect } from "react";
import styles from "../../admin.module.css";

const EVERY_MS = 5_000;

/** Waits for Vercel to put the new version live. The Store goes on working meanwhile. */
export function WaitForUpdate(props: {
  /** The version that is running now, and the one on its way. */
  from: string;
  to: string;
  /** When to stop waiting, and let the page say that something went wrong. */
  until: number;
}) {
  const { from, to, until } = props;
  useEffect(() => {
    const timer = setInterval(async () => {
      if (Date.now() > until) return location.reload();
      try {
        const response = await fetch("/admin/update/version", { cache: "no-store" });
        const { version } = (await response.json()) as { version: string };
        // A whole new page, because this one belongs to the old version.
        if (version !== from) location.search = "updated=1";
      } catch {
        // The next time may work.
      }
    }, EVERY_MS);
    return () => clearInterval(timer);
  }, [from, until]);

  return (
    <p role="status" className={styles.notice}>
      <strong>גרסה {to} בדרך.</strong> זה לוקח בדרך כלל דקה או שתיים, והחנות ממשיכה לעבוד בינתיים.
      העמוד יתרענן לבד כשהעדכון יסתיים, ואפשר גם לצאת ממנו.
    </p>
  );
}
