"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { AddOns, type AddOn } from "../products/add-ons";
import { addToCartAction } from "./actions";
import styles from "./cart.module.css";
import { QuantityField } from "./quantity-field";

type Props = { variantId: string; maxQuantity: number; addOns: AddOn[] };

export function AddToCart({ variantId, maxQuantity, addOns }: Props) {
  const [wanted, setQuantity] = useState(1);
  // Another Variant may have fewer in stock.
  const quantity = Math.min(wanted, maxQuantity);
  const [state, submit, pending] = useActionState(addToCartAction, null);
  // Once another Variant is chosen, the last result isn't about the one on the screen.
  const result = !pending && state?.variantId === variantId ? state : null;
  return (
    <form action={submit} className={styles.add}>
      <input type="hidden" name="variantId" value={variantId} />
      {addOns.length > 0 && <AddOns addOns={addOns} />}
      <QuantityField quantity={quantity} max={maxQuantity} onChange={setQuantity} />
      <button className={styles.primary} aria-disabled={pending}>
        הוספה לעגלה
      </button>
      <p role="status" className={result?.added === false ? styles.error : undefined}>
        {result?.message} {result?.added && <Link href="/cart">מעבר לעגלה</Link>}
      </p>
    </form>
  );
}
