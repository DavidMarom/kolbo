"use client";

import { startTransition, useActionState, useId, useRef, useState } from "react";
import { countVariants, MAX_VARIANTS, type OptionInput } from "@/catalog/option-input";
import styles from "../../../../admin.module.css";
import type { OptionsFormState } from "../../actions";

type Draft = {
  key: string;
  id?: string;
  name: string;
  values: { key: string; id?: string; value: string }[];
  /** What is typed in the field for new values, and not added yet. */
  adding: string;
};

type Props = {
  action: (previous: OptionsFormState | null, json: string) => Promise<OptionsFormState>;
  savedOptions: (OptionInput & { id: string })[];
};

const newOption = (): Draft => ({ key: newKey(), name: "", values: [], adding: "" });

export function OptionsForm({ action, savedOptions }: Props) {
  const [drafts, setDrafts] = useState<Draft[]>(() =>
    savedOptions.length > 0
      ? savedOptions.map((option) => ({
          ...option,
          key: option.id,
          values: option.values.map((value) => ({ ...value, key: value.id! })),
          adding: "",
        }))
      : [{ key: "first", name: "", values: [], adding: "" }],
  );
  const [state, submit, pending] = useActionState(action, null);
  const addButton = useRef<HTMLButtonElement>(null);

  const change = (key: string, update: (draft: Draft) => Draft) =>
    setDrafts((drafts) => drafts.map((draft) => (draft.key === key ? update(draft) : draft)));

  const complete = drafts.map(withAdded).filter(({ name, values }) => name || values.length > 0);
  const count = countVariants(complete);
  const removed = removedNames(savedOptions, complete);

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        // Values that were typed but not added are saved too.
        setDrafts((drafts) => drafts.map(withAdded));
        startTransition(() => submit(JSON.stringify(complete)));
      }}
    >
      {state && (
        <p role="alert" className={styles.error}>
          {state.error}
        </p>
      )}
      {drafts.map((draft, index) => (
        <OptionFields
          key={draft.key}
          number={index + 1}
          draft={draft}
          onChange={(update) => change(draft.key, update)}
          onRemove={() => {
            setDrafts((drafts) => drafts.filter(({ key }) => key !== draft.key));
            addButton.current?.focus();
          }}
        />
      ))}
      <button
        ref={addButton}
        type="button"
        className={styles.secondary}
        onClick={() => setDrafts((drafts) => [...drafts, newOption()])}
      >
        הוספת אפשרות
      </button>
      <p role="status" className={styles.hint}>
        {complete.length === 0
          ? "בלי אפשרויות, למוצר יש מחיר אחד ותמונה אחת."
          : `אחרי השמירה יהיו ${count} וריאנטים (עד ${MAX_VARIANTS}).`}
      </p>
      {removed.length > 0 && (
        <p role="status" className={styles.error}>
          הוסרו: {removed.join(", ")}. השמירה תמחק וריאנטים, עם המחירים והתמונות שלהם.
        </p>
      )}
      <button className={styles.primary} disabled={pending}>
        {pending ? "שומר…" : "שמירת האפשרויות"}
      </button>
    </form>
  );
}

function OptionFields(props: {
  number: number;
  draft: Draft;
  onChange: (update: (draft: Draft) => Draft) => void;
  onRemove: () => void;
}) {
  const { number, draft, onChange, onRemove } = props;
  const id = useId();
  const addField = useRef<HTMLInputElement>(null);
  const setValues = (update: (values: Draft["values"]) => Draft["values"]) =>
    onChange((draft) => ({ ...draft, values: update(draft.values) }));

  return (
    <fieldset className={styles.panel}>
      <legend>אפשרות {number}</legend>
      <div className={styles.field}>
        <label htmlFor={`${id}-name`}>שם האפשרות</label>
        <input
          id={`${id}-name`}
          value={draft.name}
          placeholder="למשל מידה"
          onChange={({ target: { value } }) => onChange((draft) => ({ ...draft, name: value }))}
        />
      </div>
      {draft.values.length > 0 && (
        <ul className={styles.values} aria-label="ערכים">
          {draft.values.map(({ key, value }, index) => (
            <li key={key}>
              <input
                aria-label={`ערך ${index + 1}`}
                value={value}
                onChange={({ target }) =>
                  setValues((values) =>
                    values.map((item) =>
                      item.key === key ? { ...item, value: target.value } : item,
                    ),
                  )
                }
              />
              <button
                type="button"
                className={styles.secondary}
                aria-label={`הזזה למעלה: ${value}`}
                disabled={index === 0}
                onClick={() =>
                  setValues((values) => {
                    const moved = [...values];
                    moved.splice(index - 1, 0, ...moved.splice(index, 1));
                    return moved;
                  })
                }
              >
                ↑
              </button>
              <button
                type="button"
                className={styles.danger}
                aria-label={`הסרה: ${value}`}
                onClick={() => {
                  setValues((values) => values.filter((item) => item.key !== key));
                  addField.current?.focus();
                }}
              >
                הסרה
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className={styles.field}>
        <label htmlFor={`${id}-add`}>ערכים חדשים</label>
        <div className={styles.addRow}>
          <input
            ref={addField}
            id={`${id}-add`}
            aria-describedby={`${id}-hint`}
            value={draft.adding}
            onChange={({ target: { value } }) => onChange((draft) => ({ ...draft, adding: value }))}
            onKeyDown={(event) => {
              if (event.key !== "Enter" || event.nativeEvent.isComposing) return;
              event.preventDefault();
              onChange(withAdded);
            }}
          />
          <button type="button" className={styles.secondary} onClick={() => onChange(withAdded)}>
            הוספה
          </button>
        </div>
        <p id={`${id}-hint`} className={styles.hint}>
          אפשר להקליד כמה ערכים עם פסיק ביניהם, למשל S, M, L.
        </p>
      </div>
      <button type="button" className={styles.danger} onClick={onRemove}>
        הסרת האפשרות
      </button>
    </fieldset>
  );
}

/** Turns what is typed in the field for new values, separated by commas, into values. */
function withAdded(draft: Draft): Draft {
  const added = draft.adding
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (added.length === 0) return draft;
  return {
    ...draft,
    adding: "",
    values: [...draft.values, ...added.map((value) => ({ key: newKey(), value }))],
  };
}

/** The saved options and values that are no longer there, so that their Variants will be deleted. */
function removedNames(saved: Props["savedOptions"], drafts: Draft[]): string[] {
  return saved.flatMap((option) => {
    const draft = drafts.find(({ id }) => id === option.id);
    if (!draft) return [option.name];
    const kept = new Set(draft.values.filter(({ value }) => value.trim()).map(({ id }) => id));
    return option.values.filter(({ id }) => !kept.has(id)).map(({ value }) => value);
  });
}

let lastKey = 0;
function newKey(): string {
  return `new-${++lastKey}`;
}
