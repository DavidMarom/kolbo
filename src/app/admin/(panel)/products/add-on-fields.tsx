"use client";

import { useId, useRef, useState } from "react";
import {
  ADD_ON_PERCENT_ERROR,
  ADD_ON_PRODUCT_ERROR,
  parsePercent,
  type AddOnRow,
} from "@/catalog/add-on-input";
import styles from "../../admin.module.css";

type Row = AddOnRow & { key: number };

/**
 * The Add-ons in the Product form. Kept outside the form's own fields, which React clears after each
 * attempt to save.
 */
export function useAddOns(saved: AddOnRow[] = []) {
  const [rows, setRows] = useState<Row[]>(() => saved.map((row, key) => ({ ...row, key })));
  const nextKey = useRef(saved.length);
  return {
    rows,
    add: () => {
      const key = nextKey.current++;
      setRows((rows) => [...rows, { key, productId: "", discountPercent: "" }]);
    },
    change: (key: number, change: Partial<AddOnRow>) =>
      setRows((rows) => rows.map((row) => (row.key === key ? { ...row, ...change } : row))),
    remove: (key: number) => setRows((rows) => rows.filter((row) => row.key !== key)),
    /** Sends them in the way parseAddOns() reads. */
    writeTo: (formData: FormData) =>
      formData.set(
        "addOns",
        JSON.stringify(
          rows.map(({ productId, discountPercent }) => ({ productId, discountPercent })),
        ),
      ),
  };
}

type Props = {
  addOns: ReturnType<typeof useAddOns>;
  /** The other Products of the Store. */
  products: { id: string; name: string }[];
  error: string | undefined;
};

export function AddOnFields({ addOns, products, error }: Props) {
  const { rows } = addOns;
  const addButton = useRef<HTMLButtonElement>(null);
  const isEmpty = (row: Row) => !row.productId && !row.discountPercent.trim();
  // An error that isn't about one of the fields, such as a Product that was chosen twice.
  const generalError =
    error !== ADD_ON_PERCENT_ERROR && error !== ADD_ON_PRODUCT_ERROR ? error : undefined;

  return (
    <fieldset className={styles.panel}>
      <legend>מוצרים נלווים בהנחה (לא חובה)</legend>
      {products.length === 0 ? (
        <p className={styles.hint}>כדי להצמיד מוצר נלווה, צריך שיהיה בחנות עוד מוצר.</p>
      ) : (
        <>
          <p className={styles.hint}>
            הלקוח רואה אותם בעמוד המוצר הזה, ומקבל עליהם הנחה כשהוא קונה אותם יחד איתו. כל יחידה של
            המוצר נותנת הנחה על יחידה אחת מכל מוצר נלווה.
          </p>
          {rows.map((row, index) => (
            <AddOnRowFields
              key={row.key}
              number={index + 1}
              row={row}
              products={products.filter(
                ({ id }) => id === row.productId || !rows.some(({ productId }) => productId === id),
              )}
              showErrors={!!error && !isEmpty(row)}
              onChange={(change) => addOns.change(row.key, change)}
              onRemove={() => {
                addOns.remove(row.key);
                addButton.current?.focus();
              }}
            />
          ))}
          {generalError && (
            <p role="alert" className={styles.fieldError}>
              {generalError}
            </p>
          )}
          {rows.length < products.length && (
            <button ref={addButton} type="button" className={styles.secondary} onClick={addOns.add}>
              הוספת מוצר נלווה
            </button>
          )}
        </>
      )}
    </fieldset>
  );
}

function AddOnRowFields(props: {
  number: number;
  row: AddOnRow;
  products: { id: string; name: string }[];
  showErrors: boolean;
  onChange: (change: Partial<AddOnRow>) => void;
  onRemove: () => void;
}) {
  const { number, row, products, showErrors, onChange, onRemove } = props;
  const id = useId();
  const productError = showErrors && !row.productId ? ADD_ON_PRODUCT_ERROR : undefined;
  const percentError =
    showErrors && !parsePercent(row.discountPercent) ? ADD_ON_PERCENT_ERROR : undefined;
  return (
    <div className={styles.addOn}>
      <div className={styles.field}>
        <label htmlFor={`${id}-product`}>מוצר נלווה {number}</label>
        <select
          id={`${id}-product`}
          // React resets the form after each attempt to save, and a select goes back to its default.
          ref={(select) => {
            for (const option of select?.options ?? []) {
              option.defaultSelected = option.value === row.productId;
            }
          }}
          value={row.productId}
          aria-invalid={!!productError}
          aria-describedby={productError && `${id}-product-error`}
          onChange={({ target }) => onChange({ productId: target.value })}
        >
          <option value="">בחירת מוצר</option>
          {products.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        {productError && (
          <p id={`${id}-product-error`} className={styles.fieldError}>
            {productError}
          </p>
        )}
      </div>
      <div className={styles.field}>
        <label htmlFor={`${id}-percent`}>הנחה באחוזים</label>
        <input
          id={`${id}-percent`}
          inputMode="numeric"
          autoComplete="off"
          dir="ltr"
          value={row.discountPercent}
          aria-invalid={!!percentError}
          aria-describedby={percentError && `${id}-percent-error`}
          onChange={({ target }) => onChange({ discountPercent: target.value })}
        />
        {percentError && (
          <p id={`${id}-percent-error`} className={styles.fieldError}>
            {percentError}
          </p>
        )}
      </div>
      <button
        type="button"
        className={styles.danger}
        aria-label={`הסרת מוצר נלווה ${number}`}
        onClick={onRemove}
      >
        הסרה
      </button>
    </div>
  );
}
