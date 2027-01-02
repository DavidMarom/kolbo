import {
  corners,
  cornersLabels,
  imageShapeLabels,
  imageShapes,
  productColumns,
  type ProductDisplay,
} from "@/store/product-display";
import type { SettingsFormErrors, SettingsFormValues } from "@/store/settings-input";
import styles from "../../admin.module.css";
import { Field } from "../field";

type Option = { value: string; label: string };

const fields: { name: keyof ProductDisplay; label: string; hint?: string; options: Option[] }[] = [
  {
    name: "productColumns",
    label: "מספר המוצרים בשורה",
    hint: "במסך רחב. במסך צר מופיעים פחות, ובטלפון שניים בשורה, או אחד בערכת העיצוב ״קטלוג״.",
    options: productColumns.map((count) => ({ value: String(count), label: String(count) })),
  },
  {
    name: "productImageShape",
    label: "צורת התמונות",
    hint: "תמונה בצורה אחרת נחתכת בשוליים כדי להתאים. בעמוד המוצר היא תמיד מופיעה בשלמותה.",
    options: imageShapes.map((shape) => ({ value: shape, label: imageShapeLabels[shape] })),
  },
  {
    name: "productCorners",
    label: "פינות התמונות",
    options: corners.map((kind) => ({ value: kind, label: cornersLabels[kind] })),
  },
];

type Props = { values: SettingsFormValues; errors: SettingsFormErrors | undefined };

/** How the lists of Products look in the storefront. Each choice can stay as the Theme has it. */
export function ProductDisplayFields({ values, errors }: Props) {
  return (
    <>
      <p className={styles.hint}>
        איך נראים המוצרים בעמוד הבית, בעמוד כל המוצרים ובעמודי הקטגוריות. בחירה כאן נשמרת גם
        כשמחליפים ערכת עיצוב.
      </p>
      {fields.map(({ name, label, hint, options }) => (
        <Field key={name} label={label} hint={hint} error={errors?.[name]}>
          {(props) => (
            // The key applies the choice again after React clears the form.
            <select {...props} key={values[name]} name={name} defaultValue={values[name]}>
              <option value="">לפי ערכת העיצוב</option>
              {options.map(({ value, label }) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
      ))}
    </>
  );
}
