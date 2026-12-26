"use client";

import Image from "next/image";
import Link from "next/link";
import { startTransition, useActionState, useId, useState } from "react";
import { writeVariantsForm, type VariantFormValues } from "@/catalog/variant-input";
import styles from "../../../../admin.module.css";
import type { VariantsFormState } from "../../actions";

type Row = VariantFormValues & {
  id: string;
  name: string;
  imageUrl: string | undefined;
  imageHref: string;
};

type Props = {
  action: (previous: VariantsFormState | null, formData: FormData) => Promise<VariantsFormState>;
  variants: Row[];
};

export function VariantsForm({ action, variants }: Props) {
  const id = useId();
  const [rows, setRows] = useState(variants);
  const [priceForAll, setPriceForAll] = useState("");
  const [state, submit, pending] = useActionState(action, null);
  const change = (id: string, values: Partial<VariantFormValues>) =>
    setRows((rows) => rows.map((row) => (row.id === id ? { ...row, ...values } : row)));
  const applyPriceForAll = () => {
    if (priceForAll) setRows((rows) => rows.map((row) => ({ ...row, price: priceForAll })));
  };

  return (
    <form
      className={styles.wideForm}
      onSubmit={(event) => {
        event.preventDefault();
        startTransition(() => submit(writeVariantsForm(rows)));
      }}
    >
      {state && (
        <p role="alert" className={styles.error}>
          הווריאנטים לא נשמרו. יש לתקן את השדות המסומנים.
        </p>
      )}
      <div className={styles.field}>
        <label htmlFor={`${id}-all`}>מחיר אחיד לכל הווריאנטים</label>
        <div className={styles.addRow}>
          <input
            id={`${id}-all`}
            inputMode="decimal"
            dir="ltr"
            value={priceForAll}
            onChange={({ target }) => setPriceForAll(target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter") return;
              event.preventDefault();
              applyPriceForAll();
            }}
          />
          <button type="button" className={styles.secondary} onClick={applyPriceForAll}>
            מילוי בכל השורות
          </button>
        </div>
      </div>
      <div className={styles.scroll}>
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">וריאנט</th>
              <th scope="col">תמונה</th>
              <th scope="col">מחיר בשקלים, כולל מע״מ</th>
              <th scope="col">מחיר לפני הנחה (לא חובה)</th>
              <th scope="col">אזל מהמלאי</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const errors = state?.errors[row.id];
              return (
                <tr key={row.id}>
                  <th scope="row">{row.name}</th>
                  <td>
                    <Link
                      href={row.imageHref}
                      className={styles.imageLink}
                      aria-label={`${row.imageUrl ? "החלפת תמונה" : "הוספת תמונה"}: ${row.name}`}
                    >
                      <span className={styles.thumbnail}>
                        {row.imageUrl && <Image src={row.imageUrl} alt="" fill unoptimized />}
                      </span>
                      {row.imageUrl ? "החלפה" : "הוספה"}
                    </Link>
                  </td>
                  <td>
                    <PriceInput
                      label={`מחיר: ${row.name}`}
                      value={row.price}
                      error={errors?.price}
                      onChange={(price) => change(row.id, { price })}
                    />
                  </td>
                  <td>
                    <PriceInput
                      label={`מחיר לפני הנחה: ${row.name}`}
                      value={row.compareAtPrice}
                      error={errors?.compareAtPrice}
                      onChange={(compareAtPrice) => change(row.id, { compareAtPrice })}
                    />
                  </td>
                  <td>
                    <input
                      type="checkbox"
                      aria-label={`אזל מהמלאי: ${row.name}`}
                      checked={row.outOfStock}
                      onChange={({ target }) => change(row.id, { outOfStock: target.checked })}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className={styles.hint}>עמוד התמונה נפתח בנפרד, ולכן כדאי לשמור קודם מחירים שהשתנו כאן.</p>
      <button className={styles.primary} disabled={pending}>
        {pending ? "שומר…" : "שמירת הווריאנטים"}
      </button>
    </form>
  );
}

function PriceInput(props: {
  label: string;
  value: string;
  error: string | undefined;
  onChange: (value: string) => void;
}) {
  const { label, value, error, onChange } = props;
  const id = useId();
  return (
    <div className={styles.field}>
      <input
        aria-label={label}
        inputMode="decimal"
        dir="ltr"
        value={value}
        aria-invalid={!!error}
        aria-describedby={error && id}
        onChange={({ target }) => onChange(target.value)}
      />
      {error && (
        <p id={id} className={styles.fieldError}>
          {error}
        </p>
      )}
    </div>
  );
}
