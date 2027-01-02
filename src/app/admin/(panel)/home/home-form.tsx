"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import {
  isInTheme,
  isMovable,
  moveSection,
  sectionId,
  type CatalogSection,
  type HomeSection,
  type TextSection,
} from "@/store/home-sections";
import type { Theme } from "@/store/themes";
import styles from "../../admin.module.css";
import { Field } from "../field";
import { SaveBar } from "../long-form";
import { SaveButton, useSave } from "../save-button";
import type { HomeFormState } from "./actions";

const names: Record<HomeSection["kind"], string> = {
  hero: "התמונה הגדולה",
  deals: "במבצע עכשיו",
  products: "מוצרים",
  categories: "קטגוריות",
  text: "טקסט",
};

function describe(kind: CatalogSection, theme: Theme): ReactNode {
  switch (kind) {
    case "hero":
      return theme === "catalog" ? (
        <>
          מופיעה רק כשיש באנר משלכם, שמוסיפים ב<Link href="/admin/settings">הגדרות החנות</Link>.
        </>
      ) : (
        <>
          מוצר או באנר משלכם. בוחרים ב<Link href="/admin/settings">הגדרות החנות</Link>.
        </>
      );
    case "deals":
      return "עד שני מוצרים במבצע. כשאין מוצרים כאלה, האזור לא מופיע.";
    case "products":
      return theme === "catalog"
        ? "כל המוצרים של החנות."
        : "עד 8 מוצרים, מהחדש לישן, עם קישור לכל המוצרים.";
    case "categories":
      if (theme === "catalog") return "תמיד בצד העמוד, ובטלפון בראש העמוד.";
      return theme === "colorful"
        ? "ריבוע צבעוני לכל קטגוריה."
        : "השמות באותיות גדולות. בטלפון הם שורת קישורים קרוב לראש העמוד, בלי קשר לסדר כאן.";
  }
}

type Props = {
  action: (previous: HomeFormState | null, formData: FormData) => Promise<HomeFormState>;
  initialSections: HomeSection[];
  theme: Theme;
};

export function HomeForm({ action, initialSections, theme }: Props) {
  // Kept outside the form's own fields, which React clears after each attempt to save.
  const [sections, setSections] = useState(initialSections);
  const [announcement, setAnnouncement] = useState("");
  const list = useRef<HTMLOListElement>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  /** What gets the focus after the next render, as a selector in the list. */
  const focusNext = useRef<string>(undefined);
  const { state, submit, save } = useSave((previous: HomeFormState | null, formData: FormData) => {
    formData.set("sections", JSON.stringify(sections));
    return action(previous, formData);
  });
  const errors = state?.errors;

  useEffect(() => {
    if (!focusNext.current) return;
    list.current?.querySelector<HTMLElement>(focusNext.current)?.focus();
    focusNext.current = undefined;
  }, [sections]);

  const movable = sections.filter((section) => isMovable(section, theme));
  const fixed = sections.filter(
    (section) => isInTheme(section, theme) && !isMovable(section, theme),
  );
  const nameOf = (section: HomeSection) =>
    section.kind === "text" && section.title
      ? `${names.text}: ${section.title}`
      : names[section.kind];

  const change = (id: string, change: Partial<Omit<TextSection, "kind" | "id">>) =>
    setSections((sections) =>
      sections.map((section) => (sectionId(section) === id ? { ...section, ...change } : section)),
    );
  const move = (section: HomeSection, step: -1 | 1) => {
    const id = sectionId(section);
    const next = moveSection(sections, id, step, theme);
    const order = next.filter((section) => isMovable(section, theme));
    const place = order.findIndex((section) => sectionId(section) === id) + 1;
    // The browser drops the focus from a button that moved. At the end, only the other one works.
    const other = place === 1 ? 1 : place === order.length ? -1 : step;
    focusNext.current = `[data-section="${id}"] [data-step="${other}"]`;
    setSections(next);
    setAnnouncement(`${nameOf(section)}: מקום ${place} מתוך ${order.length}`);
  };
  const add = () => {
    // Not randomUUID(), which browsers have only over HTTPS.
    const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    focusNext.current = `[data-section="${id}"] [name="title"]`;
    setSections([...sections, { kind: "text", id, visible: true, title: "", text: "" }]);
  };

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={styles.form}>
      <p className={styles.hint}>
        האזורים מופיעים בחנות לפי הסדר כאן. אזור שלא מסומן ״מוצג״ נשאר ברשימה, והלקוחות לא רואים
        אותו.
      </p>
      <ol ref={list} className={styles.homeSections}>
        {[...fixed, ...movable].map((section) => {
          const id = sectionId(section);
          const name = nameOf(section);
          const place = movable.indexOf(section);
          const problem = errors?.sections[id];
          return (
            <li key={id} data-section={id} data-hidden={!section.visible || undefined}>
              <div className={styles.homeSectionRow}>
                <div className={styles.moveButtons}>
                  {place >= 0 && (
                    <>
                      <MoveButton
                        step={-1}
                        label={`הזזה למעלה: ${name}`}
                        disabled={place === 0}
                        onClick={() => move(section, -1)}
                      />
                      <MoveButton
                        step={1}
                        label={`הזזה למטה: ${name}`}
                        disabled={place === movable.length - 1}
                        onClick={() => move(section, 1)}
                      />
                    </>
                  )}
                </div>
                <div>
                  <h2>{names[section.kind]}</h2>
                  {section.kind !== "text" && (
                    <p className={styles.hint}>{describe(section.kind, theme)}</p>
                  )}
                </div>
                <label className={styles.checkbox}>
                  <input
                    type="checkbox"
                    // React resets the form after each attempt to save, to what is the default.
                    ref={(box) => {
                      if (box) box.defaultChecked = section.visible;
                    }}
                    checked={section.visible}
                    aria-label={`מוצג: ${name}`}
                    onChange={({ target }) => change(id, { visible: target.checked })}
                  />
                  מוצג
                </label>
              </div>
              {section.kind === "text" && (
                <div className={styles.homeSectionFields}>
                  <Field label="כותרת (לא חובה)" error={problem?.title}>
                    {(props) => (
                      <input
                        {...props}
                        name="title"
                        value={section.title}
                        onChange={({ target }) => change(id, { title: target.value })}
                      />
                    )}
                  </Field>
                  <Field label="טקסט" hint="ירידות שורה נשמרות." error={problem?.text}>
                    {(props) => (
                      <textarea
                        {...props}
                        rows={5}
                        value={section.text}
                        onChange={({ target }) => change(id, { text: target.value })}
                      />
                    )}
                  </Field>
                  <button
                    type="button"
                    className={styles.danger}
                    aria-label={`מחיקה: ${name}`}
                    onClick={() => {
                      setSections(sections.filter((other) => other !== section));
                      addButton.current?.focus();
                    }}
                  >
                    מחיקת האזור
                  </button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
      <p role="status" className={styles.visuallyHidden}>
        {announcement}
      </p>
      <button ref={addButton} type="button" className={styles.secondary} onClick={add}>
        הוספת אזור טקסט
      </button>
      <SaveBar
        errors={errors}
        message={errors?.general ?? "עמוד הבית לא נשמר. יש לתקן את השדות המסומנים."}
      >
        <SaveButton save={save} extra={sections}>
          שמירת עמוד הבית
        </SaveButton>
      </SaveBar>
    </form>
  );
}

function MoveButton(props: {
  step: -1 | 1;
  label: string;
  disabled: boolean;
  onClick: () => void;
}) {
  const { step, label, disabled, onClick } = props;
  return (
    <button
      type="button"
      data-step={step}
      aria-label={label}
      title={step < 0 ? "הזזה למעלה" : "הזזה למטה"}
      disabled={disabled}
      onClick={onClick}
    >
      <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2">
        <path d={step < 0 ? "M12 19V5M5 12l7-7 7 7" : "M12 5v14M5 12l7 7 7-7"} />
      </svg>
    </button>
  );
}
