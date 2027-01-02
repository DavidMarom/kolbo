"use client";

import { useState } from "react";
import type { SettingsFormValues } from "@/store/settings-input";
import type { Theme } from "@/store/themes";
import styles from "../../admin.module.css";
import { Field } from "../field";
import { FormSection, SaveBar } from "../long-form";
import { SaveButton, useSave } from "../save-button";
import { describeImage, ImageField, type PickedImage } from "../products/image-field";
import type { SettingsFormState } from "./actions";
import { FontsField } from "./fonts-field";
import { ThemeField } from "./theme-field";

type Props = {
  action: (previous: SettingsFormState | null, formData: FormData) => Promise<SettingsFormState>;
  initialValues: SettingsFormValues;
  savedLogoUrl: string | undefined;
  /** The name that the storefront shows when the field is empty. */
  defaultName: string;
  /** What can be the Featured Product. Newest first. */
  products: { id: string; label: string }[];
};

export function SettingsForm({
  action,
  initialValues,
  savedLogoUrl,
  defaultName,
  products,
}: Props) {
  // Kept outside the form's own fields, which React clears after each attempt to save.
  const [logo, setLogo] = useState<PickedImage>();
  const [logoBusy, setLogoBusy] = useState(false);
  // The Theme that is marked, whose own fonts the FontsField shows.
  const [theme, setTheme] = useState(initialValues.theme as Theme);
  const { state, submit, save } = useSave(
    (previous: SettingsFormState | null, formData: FormData) => {
      if (logo) formData.set("image", logo);
      else if (logo === null) formData.set("removeImage", "on");
      return action(previous, formData);
    },
  );
  const values = state?.values ?? initialValues;
  const errors = state?.errors;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={`${styles.form} ${styles.longForm}`}>
      <FormSection title="שם ולוגו">
        <Field
          label="שם החנות"
          hint={`יופיע בראש החנות, בתחתית שלה ובלשונית הדפדפן. אם השדה ריק, יופיע "${defaultName}".`}
          error={errors?.name}
        >
          {(props) => <input {...props} name="name" defaultValue={values.name} />}
        </Field>
        <ImageField
          texts={{
            label: "לוגו (לא חובה)",
            title: "הלוגו של החנות",
            add: "הוספת לוגו",
            edit: "עריכת הלוגו",
            hint: "יופיע בראש החנות במקום השם. כדאי להעלות לוגו בלי שוליים, על רקע לבן או שקוף.",
          }}
          savedUrl={savedLogoUrl}
          picked={logo}
          onPick={setLogo}
          busy={logoBusy}
          onBusy={setLogoBusy}
          error={errors?.logo}
        />
      </FormSection>
      <FormSection title="עיצוב">
        {/* The key applies the choice again after React clears the form. */}
        <ThemeField
          key={values.theme}
          values={values}
          onPick={setTheme}
          error={errors?.theme ?? errors?.colors}
        />
        <FontsField values={values} theme={theme} />
        <Field
          label="המוצר בתמונה הגדולה בעמוד הבית"
          hint="אם למוצר שנבחר אין תמונה או שהוא אזל מהמלאי, יופיע במקומו המוצר האחרון שעלה ואפשר לקנות. בערכת העיצוב ״קטלוג״ אין תמונה גדולה."
          error={errors?.featuredProductId}
        >
          {(props) => (
            <select
              {...props}
              // Applies the choice again after React clears the form.
              key={values.featuredProductId}
              name="featuredProductId"
              defaultValue={values.featuredProductId}
            >
              <option value="">המוצר האחרון שעלה</option>
              {products.map(({ id, label }) => (
                <option key={id} value={id}>
                  {label}
                </option>
              ))}
            </select>
          )}
        </Field>
      </FormSection>
      <FormSection title="פס הודעה בראש החנות">
        <fieldset aria-label="פס הודעה בראש החנות" className={styles.choices}>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              name="announcementEnabled"
              // Applies the choice again after React clears the form.
              key={values.announcementEnabled}
              defaultChecked={!!values.announcementEnabled}
              aria-describedby="announcement-hint"
            />
            להציג את הפס בחנות
          </label>
          <p id="announcement-hint" className={styles.hint}>
            פס צבעוני מעל ראש החנות, בכל העמודים. כשהתיבה לא מסומנת הפס לא מופיע, והתוכן נשמר כאן
            לפעם הבאה.
          </p>
          <Field
            label="ההודעה בפס"
            hint="משפט קצר, למשל: משלוח חינם בהזמנה מעל 200 ₪."
            error={errors?.announcementText}
          >
            {(props) => (
              <input {...props} name="announcementText" defaultValue={values.announcementText} />
            )}
          </Field>
          <Field
            label="קישור (לא חובה)"
            hint="לאן עוברים בלחיצה על ההודעה. אפשר להעתיק את הכתובת של העמוד משורת הכתובת בדפדפן."
            error={errors?.announcementLink}
          >
            {(props) => (
              <input
                {...props}
                name="announcementLink"
                type="url"
                dir="ltr"
                defaultValue={values.announcementLink}
              />
            )}
          </Field>
          <Field
            label="צבע הפס"
            hint="צבע הכיתוב מתאים את עצמו, כדי שיהיה קריא."
            error={errors?.announcementColor}
          >
            {(props) => (
              <input
                {...props}
                name="announcementColor"
                type="color"
                defaultValue={values.announcementColor}
              />
            )}
          </Field>
        </fieldset>
      </FormSection>
      <FormSection title="פופ-אפ בכניסה לחנות">
        <fieldset aria-label="פופ-אפ בכניסה לחנות" className={styles.choices}>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              name="popupEnabled"
              // Applies the choice again after React clears the form.
              key={values.popupEnabled}
              defaultChecked={!!values.popupEnabled}
              aria-describedby="popup-hint"
            />
            להציג את הפופ-אפ בחנות
          </label>
          <p id="popup-hint" className={styles.hint}>
            כל מבקר יראה אותו פעם אחת בכל ביקור, ושוב אם התוכן משתנה. כשהתיבה לא מסומנת הפופ-אפ לא
            מופיע, והתוכן נשמר כאן לפעם הבאה.
          </p>
          <Field label="כותרת" error={errors?.popupTitle}>
            {(props) => <input {...props} name="popupTitle" defaultValue={values.popupTitle} />}
          </Field>
          <Field label="טקסט" hint="ירידות שורה נשמרות." error={errors?.popupText}>
            {(props) => (
              <textarea {...props} name="popupText" rows={5} defaultValue={values.popupText} />
            )}
          </Field>
        </fieldset>
      </FormSection>
      <FormSection title="שירות לקוחות ותנאי שימוש">
        <Field
          label="טלפון של שירות הלקוחות (לא חובה)"
          hint="יופיע בתחתית החנות."
          error={errors?.supportPhone}
        >
          {(props) => (
            <input
              {...props}
              name="supportPhone"
              type="tel"
              dir="ltr"
              defaultValue={values.supportPhone}
            />
          )}
        </Field>
        <Field
          label="מייל של שירות הלקוחות (לא חובה)"
          hint="יופיע בתחתית החנות."
          error={errors?.supportEmail}
        >
          {(props) => (
            <input
              {...props}
              name="supportEmail"
              type="email"
              dir="ltr"
              defaultValue={values.supportEmail}
            />
          )}
        </Field>
        <Field
          label="תנאי שימוש (לא חובה)"
          hint="יופיעו בעמוד משלהם, עם קישור מתחתית החנות. ירידות שורה נשמרות. אם השדה ריק, אין עמוד ואין קישור."
          error={errors?.terms}
        >
          {(props) => <textarea {...props} name="terms" rows={16} defaultValue={values.terms} />}
        </Field>
      </FormSection>
      <SaveBar errors={errors} message="ההגדרות לא נשמרו. יש לתקן את השדות המסומנים.">
        <SaveButton save={save} extra={describeImage(logo, savedLogoUrl)} busy={logoBusy}>
          שמירת ההגדרות
        </SaveButton>
      </SaveBar>
    </form>
  );
}
