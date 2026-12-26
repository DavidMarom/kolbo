"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { addToCartAction } from "./actions";
import styles from "./cart.module.css";
import { QuantityField } from "./quantity-field";

export function AddToCart({ variantId }: { variantId: string }) {
  const [quantity, setQuantity] = useState(1);
  const [state, submit, pending] = useActionState(addToCartAction, null);
  // Once another Variant is chosen, the last result isn't about the one on the screen.
  const result = !pending && state?.variantId === variantId ? state : null;
  return (
    <form action={submit} className={styles.add}>
      <input type="hidden" name="variantId" value={variantId} />
      <QuantityField quantity={quantity} onChange={setQuantity} />
      <button className={styles.primary} aria-disabled={pending}>
        הוספה לעגלה
      </button>
      <p role="status" className={result?.added === false ? styles.error : undefined}>
        {result?.message} {result?.added && <Link href="/cart">מעבר לעגלה</Link>}
      </p>
    </form>
  );
}
