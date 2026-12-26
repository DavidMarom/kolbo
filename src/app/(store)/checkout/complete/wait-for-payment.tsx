"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import styles from "../checkout.module.css";

const EVERY_MS = 3000;
const TIMES = 20;

/** Tranzila's notification can arrive a little after the Customer does. */
export function WaitForPayment({ orderNumber }: { orderNumber: number }) {
  const router = useRouter();
  const [checks, setChecks] = useState(0);
  const waiting = checks < TIMES;
  useEffect(() => {
    if (!waiting) return;
    const timer = setTimeout(() => {
      router.refresh();
      setChecks(checks + 1);
    }, EVERY_MS);
    return () => clearTimeout(timer);
  }, [router, checks, waiting]);

  return (
    <div role="status" className={styles.notice}>
      {waiting ? (
        <p>בודקים מול חברת הסליקה שהתשלום עבר. זה לוקח בדרך כלל כמה שניות, ואין צורך לשלם שוב.</p>
      ) : (
        <p>
          <strong>האישור מתעכב.</strong> אין צורך לשלם שוב. כדאי לפנות לחנות עם מספר ההזמנה{" "}
          <bdi dir="ltr">#{orderNumber}</bdi>, או <Link href="/checkout/complete">לבדוק שוב</Link>{" "}
          בעוד כמה דקות.
        </p>
      )}
    </div>
  );
}
