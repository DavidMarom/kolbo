"use client";

import { useId, useState } from "react";
import { combine, countVariants, MAX_VARIANTS, type OptionInput } from "@/catalog/option-input";
import { parseStock, STOCK_ERROR, stockKey } from "@/catalog/stock-input";
import styles from "../../admin.module.css";
import { Field } from "../field";

/** The options that every Product form offers. Others are added on the options page. */
const KINDS = [
  {
    name: "צבע",
    aliases: ["צבע", "צבעים"],
    none: "בלי צבע",
    add: "צבע אחר",
    example: "למשל טורקיז. אפשר כמה, עם פסיק ביניהם.",
    presets: ["שחור", "לבן", "אפור", "כחול", "אדום", "ירוק", "צהוב", "ורוד", "חום", "בז׳"],
  },
  {
    name: "מידה",
    aliases: ["מידה", "מידות"],
    none: "בלי מידה",
    add: "מידה אחרת",
    example: "למשל 38, 39, 40.",
    presets: ["XS", "S", "M", "L", "XL", "XXL"],
  },
];
type Kind = (typeof KINDS)[number];

/** The options and stocks of the saved Product, by stockKey(). */
export type SavedStock = { options: OptionInput[]; stocks: Record<string, string> };

const NOTHING: SavedStock = { options: [], stocks: {} };
const isKind = (kind: Kind) => (option: OptionInput) => kind.aliases.includes(option.name);

/**
 * The colors, sizes and stocks in the Product form. Kept outside the form's own fields, which React
 * clears after each attempt to save.
 */
export function useStock(saved: SavedStock = NOTHING) {
  const [chosen, setChosen] = useState(saved.options);
  /** What is typed in the field for other values, by the name of the kind. */
  const [adding, setAdding] = useState<Record<string, string>>({});
  const [typed, setTyped] = useState<Record<string, string>>({});

  // What is typed counts right away, so it can't be forgotten when saving.
  const options = KINDS.reduce(
    (options, kind) => addValues(options, kind, split(adding[kind.name]), saved),
    chosen,
  );
  const combinations =
    countVariants(options) > MAX_VARIANTS
      ? []
      : combine(options.map(({ values }) => values.map(({ value }) => value)));
  const rows = combinations.map((values) => {
    const key = stockKey(values);
    const savedStock = saved.stocks[key];
    const stock = typed[key] ?? savedStock ?? "";
    return { key, name: values.join(" / "), stock, changed: stock !== savedStock };
  });
  const changed =
    JSON.stringify(options) !== JSON.stringify(saved.options) || rows.some((row) => row.changed);

  return {
    saved,
    options,
    rows,
    adding,
    setAdding: (kind: Kind, text: string) => setAdding({ ...adding, [kind.name]: text }),
    /** Turns what is typed into values that were chosen. */
    add: (kind: Kind) => {
      setChosen(addValues(chosen, kind, split(adding[kind.name]), saved));
      setAdding({ ...adding, [kind.name]: "" });
    },
    toggle: (kind: Kind, value: string) =>
      setChosen(
        chosen.find(isKind(kind))?.values.some((item) => item.value === value)
          ? removeValue(chosen, kind, value)
          : addValues(chosen, kind, [value], saved),
      ),
    clear: (kind: Kind) => {
      setChosen(chosen.filter((option) => !isKind(kind)(option)));
      setAdding({ ...adding, [kind.name]: "" });
    },
    setStock: (key: string, stock: string) => setTyped({ ...typed, [key]: stock }),
    setAllStocks: (stock: string) =>
      setTyped({ ...typed, ...Object.fromEntries(rows.map(({ key }) => [key, stock])) }),
    /** Sends only what the Merchant changed, in the way parseStockForm() reads it. */
    writeTo: (formData: FormData) => {
      if (!changed) return;
      formData.set("options", JSON.stringify(options));
      formData.set("stocks", JSON.stringify(rows.map((row) => (row.changed ? row.stock : null))));
    },
  };
}

export function StockFields({
  stock,
  error,
}: {
  stock: ReturnType<typeof useStock>;
  error: string | undefined;
}) {
  const { options, rows, saved } = stock;
  const [stockForAll, setStockForAll] = useState("");
  const count = countVariants(options);
  const others = options.filter((option) => !KINDS.some((kind) => isKind(kind)(option)));
  const removed = saved.options.flatMap((option) => {
    const left = options.find(({ id }) => id === option.id);
    if (!left) return [option.name];
    return option.values
      .filter(({ id }) => !left.values.some((value) => value.id === id))
      .map(({ value }) => value);
  });
  const showError = (text: string) =>
    error && parseStock(text) === undefined ? STOCK_ERROR : undefined;

  return (
    <>
      {KINDS.map((kind) => (
        <KindFields key={kind.name} kind={kind} stock={stock} />
      ))}
      {others.map(({ name, values }) => (
        <p key={name} className={styles.hint}>
          {name}: {values.map(({ value }) => value).join(", ")}
        </p>
      ))}
      {removed.length > 0 && (
        <p role="status" className={styles.error}>
          הוסרו: {removed.join(", ")}. השמירה תמחק את השילובים האלה, עם המחירים והתמונות שלהם.
        </p>
      )}
      {error && error !== STOCK_ERROR && (
        <p role="alert" className={styles.fieldError}>
          {error}
        </p>
      )}
      {options.length === 0 ? (
        <Field
          label="כמות במלאי"
          hint="0: אזל מהמלאי. שדה ריק: נמכר בלי הגבלת כמות."
          error={showError(rows[0]!.stock)}
        >
          {(props) => (
            <input
              {...props}
              inputMode="numeric"
              autoComplete="off"
              dir="ltr"
              value={rows[0]!.stock}
              onChange={({ target }) => stock.setStock(rows[0]!.key, target.value)}
            />
          )}
        </Field>
      ) : count > MAX_VARIANTS ? (
        <p role="status" className={styles.fieldError}>
          יש {count} שילובים, ואפשר עד {MAX_VARIANTS}. צריך להסיר חלק מהערכים.
        </p>
      ) : (
        <fieldset className={styles.panel}>
          <legend>כמות במלאי לכל שילוב</legend>
          <p className={styles.hint}>0: אזל מהמלאי. שדה ריק: נמכר בלי הגבלת כמות.</p>
          {rows.length > 1 && (
            <div className={styles.addRow}>
              <input
                data-helper
                aria-label="כמות לכל השילובים"
                placeholder="כמות לכל השילובים"
                inputMode="numeric"
                autoComplete="off"
                value={stockForAll}
                onChange={({ target }) => setStockForAll(target.value)}
                onKeyDown={(event) => {
                  if (event.key !== "Enter") return;
                  event.preventDefault();
                  stock.setAllStocks(stockForAll);
                }}
              />
              <button
                type="button"
                className={styles.secondary}
                onClick={() => stock.setAllStocks(stockForAll)}
              >
                מילוי בכל השורות
              </button>
            </div>
          )}
          <table className={styles.table}>
            <thead>
              <tr>
                <th scope="col">{options.map(({ name }) => name).join(" / ")}</th>
                <th scope="col">כמות</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.key}>
                  <th scope="row">{row.name}</th>
                  <td>
                    <StockInput
                      label={`כמות: ${row.name}`}
                      value={row.stock}
                      error={showError(row.stock)}
                      onChange={(value) => stock.setStock(row.key, value)}
                    />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </fieldset>
      )}
    </>
  );
}

/** The stock of one Variant, in a table. */
export function StockInput(props: {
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
        inputMode="numeric"
        autoComplete="off"
        placeholder="בלי הגבלה"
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

function KindFields({ kind, stock }: { kind: Kind; stock: ReturnType<typeof useStock> }) {
  const id = useId();
  const values = stock.options.find(isKind(kind))?.values.map(({ value }) => value) ?? [];
  const typing = split(stock.adding[kind.name]);
  const custom = values.filter((value) => !kind.presets.includes(value) && !typing.includes(value));
  return (
    <fieldset className={styles.choices}>
      <legend>{kind.name}</legend>
      <div className={styles.chips}>
        <button type="button" aria-pressed={values.length === 0} onClick={() => stock.clear(kind)}>
          {kind.none}
        </button>
        {[...kind.presets, ...custom].map((value) => (
          <button
            key={value}
            type="button"
            aria-pressed={values.includes(value)}
            onClick={() => stock.toggle(kind, value)}
          >
            {value}
          </button>
        ))}
      </div>
      <div className={styles.field}>
        <label htmlFor={id}>{kind.add}</label>
        <div className={styles.addRow}>
          <input
            id={id}
            autoComplete="off"
            aria-describedby={`${id}-hint`}
            value={stock.adding[kind.name] ?? ""}
            onChange={({ target }) => stock.setAdding(kind, target.value)}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              stock.add(kind);
            }}
          />
          <button type="button" className={styles.secondary} onClick={() => stock.add(kind)}>
            הוספה
          </button>
        </div>
        <p id={`${id}-hint`} className={styles.hint}>
          {kind.example}
        </p>
      </div>
    </fieldset>
  );
}

const split = (text = "") =>
  text
    .split(",")
    .map((value) => value.trim().replace(/\s+/g, " "))
    .filter(Boolean);

/** A value that was saved before gets its id back, so its Variants keep their prices and images. */
function addValues(
  options: OptionInput[],
  kind: Kind,
  added: string[],
  saved: SavedStock,
): OptionInput[] {
  if (added.length === 0) return options;
  const savedOption = saved.options.find(isKind(kind));
  const option = options.find(isKind(kind));
  const values = [...(option?.values ?? [])];
  for (const value of added) {
    if (values.some((item) => item.value === value)) continue;
    // Sizes go in their usual order, whatever the order they are chosen in.
    const rank = kind.presets.indexOf(value);
    const next = values.findIndex((item) => rank >= 0 && kind.presets.indexOf(item.value) > rank);
    const item = savedOption?.values.find((item) => item.value === value) ?? { value };
    values.splice(next < 0 ? values.length : next, 0, item);
  }
  if (option) return options.map((item) => (item === option ? { ...option, values } : item));
  const position = savedOption
    ? saved.options.indexOf(savedOption)
    : saved.options.length === 0
      ? KINDS.indexOf(kind)
      : options.length;
  return options.toSpliced(position, 0, {
    id: savedOption?.id,
    name: savedOption?.name ?? kind.name,
    values,
  });
}

function removeValue(options: OptionInput[], kind: Kind, value: string): OptionInput[] {
  return options
    .map((option) =>
      isKind(kind)(option)
        ? { ...option, values: option.values.filter((item) => item.value !== value) }
        : option,
    )
    .filter(({ values }) => values.length > 0);
}
