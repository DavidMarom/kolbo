"use client";

import { useEffect, useRef } from "react";
import styles from "../checkout.module.css";

type Props = { action: string; fields: Record<string, string> };

/** Opens the hosted payment page in an iframe, so card details never reach the Store. */
export function PaymentFrame({ action, fields }: Props) {
  const form = useRef<HTMLFormElement>(null);
  useEffect(() => form.current?.submit(), []);

  return (
    <div>
      <form ref={form} action={action} method="post" target="tranzila">
        {Object.entries(fields).map(([name, value]) => (
          <input key={name} type="hidden" name={name} value={value} />
        ))}
        <noscript>
          <button className={styles.primary}>פתיחת טופס התשלום</button>
        </noscript>
      </form>
      <iframe name="tranzila" title="תשלום מאובטח בכרטיס אשראי" className={styles.paymentFrame} />
    </div>
  );
}
