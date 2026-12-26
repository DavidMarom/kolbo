"use client";

import { useId, useState } from "react";
import { MAX_QUANTITY, parseQuantity } from "@/cart/lines";
import store from "../store.module.css";
import styles from "./cart.module.css";

type Props = {
  /** Tells apart the fields of a page with several, for screen readers. */
  itemName?: string;
  quantity: number;
  /** The most that can be ordered now. */
  max: number;
  onChange: (quantity: number) => void;
};

/** A quantity with minus and plus buttons. A typed one counts once the Customer leaves the field. */
export function QuantityField({ itemName, quantity, max, onChange }: Props) {
  const id = useId();
  const [draft, setDraft] = useState<string>();
  const suffix = itemName ? `: ${itemName}` : "";

  const commit = (next: number | undefined) => {
    setDraft(undefined); // Goes back to the last quantity if this one can't be read.
    if (!next) return;
    const allowed = Math.min(next, max);
    if (allowed !== quantity) onChange(allowed);
  };
  const step = (by: number) => {
    const next = quantity + by;
    if (next >= 1 && next <= max) commit(next);
  };

  return (
    <div className={styles.quantity}>
      <label htmlFor={id}>
        כמות<span className={store.visuallyHidden}>{suffix}</span>
      </label>
      {/* aria-disabled and not disabled, so that the button keeps the keyboard focus. */}
      <button
        type="button"
        aria-label={`הפחתת הכמות${suffix}`}
        aria-disabled={quantity <= 1}
        onClick={() => step(-1)}
      >
        −
      </button>
      <input
        id={id}
        name="quantity"
        inputMode="numeric"
        autoComplete="off"
        value={draft ?? quantity}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={() => draft !== undefined && commit(parseQuantity(draft))}
        onKeyDown={(event) => {
          if (event.key === "Enter" && draft !== undefined) commit(parseQuantity(draft));
        }}
      />
      <button
        type="button"
        aria-label={`הגדלת הכמות${suffix}`}
        aria-disabled={quantity >= max}
        onClick={() => step(1)}
      >
        +
      </button>
      {quantity >= max && max < MAX_QUANTITY && (
        <span className={styles.stockLimit}>
          {max === 1 ? "נשאר 1 במלאי" : `נשארו ${max} במלאי`}
        </span>
      )}
    </div>
  );
}
