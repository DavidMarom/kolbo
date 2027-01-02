import { useState } from "react";
import {
  defaultFonts,
  fontChoices,
  fontLabels,
  fontRoles,
  fontVariables,
  type FontRole,
} from "@/store/fonts";
import type { SettingsFormValues } from "@/store/settings-input";
import type { Theme } from "@/store/themes";
import styles from "../../admin.module.css";
import { Field } from "../field";

const roleFields = {
  title: { name: "titleFont", label: "פונט לכותרות", hint: "גם לשם החנות, כשאין לוגו." },
  body: { name: "bodyFont", label: "פונט לטקסט", hint: "לתיאורים, למחירים, לתפריט ולכפתורים." },
} as const satisfies Record<FontRole, object>;

/** The choice of the storefront's two fonts, and how they look together. */
export function FontsField({ values, theme }: { values: SettingsFormValues; theme: Theme }) {
  const [fonts, setFonts] = useState<Record<FontRole, string>>({
    title: values.titleFont,
    body: values.bodyFont,
  });
  return (
    <>
      {fontRoles.map((role) => {
        const { name, label, hint } = roleFields[role];
        return (
          <Field key={role} label={label} hint={hint} error={undefined}>
            {(props) => (
              <select
                {...props}
                // Applies the choice again after React clears the form.
                key={values[name]}
                name={name}
                defaultValue={values[name]}
                onChange={(event) => setFonts({ ...fonts, [role]: event.target.value })}
              >
                <option value="">
                  {`כמו בערכת העיצוב: ${fontLabels[defaultFonts[theme][role]]}`}
                </option>
                {fontChoices[role].map((font) => (
                  <option key={font} value={font}>
                    {fontLabels[font]}
                  </option>
                ))}
              </select>
            )}
          </Field>
        );
      })}
      <figure className={styles.fontPreview} style={fontVariables(theme, fonts)}>
        <figcaption className={styles.hint}>כך הם נראים יחד:</figcaption>
        <div data-theme={theme}>
          <p>ספל קרמיקה בעבודת יד</p>
          <p>
            כל ספל נצבע ביד ולכן אין שניים זהים. <strong>‏89.90 ₪</strong>
          </p>
        </div>
      </figure>
    </>
  );
}
