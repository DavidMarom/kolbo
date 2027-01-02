"use client";

import { useState } from "react";
import { bannerLinkValue, type SettingsFormValues } from "@/store/settings-input";
import type { Theme } from "@/store/themes";
import styles from "../../admin.module.css";
import { Field } from "../field";
import { FormSection, SaveBar } from "../long-form";
import { SaveButton, useSave } from "../save-button";
import { describeImage, ImageField, type PickedImage } from "../products/image-field";
import type { SettingsFormState } from "./actions";
import { FontsField } from "./fonts-field";
import { ProductDisplayFields } from "./product-display-fields";
import { ThemeField } from "./theme-field";

type Props = {
  action: (previous: SettingsFormState | null, formData: FormData) => Promise<SettingsFormState>;
  initialValues: SettingsFormValues;
  savedLogoUrl: string | undefined;
  savedBannerUrl: string | undefined;
  /** The name that the storefront shows when the field is empty. */
  defaultName: string;
  /** Newest first. The label also says why a Product can't be the Featured Product. */
  products: { id: string; name: string; label: string }[];
  categories: { id: string; name: string }[];
};

export function SettingsForm({
  action,
  initialValues,
  savedLogoUrl,
  savedBannerUrl,
  defaultName,
  products,
  categories,
}: Props) {
  // Kept outside the form's own fields, which React clears after each attempt to save.
  const [logo, setLogo] = useState<PickedImage>();
  const [logoBusy, setLogoBusy] = useState(false);
  const [banner, setBanner] = useState<PickedImage>();
  const [bannerBusy, setBannerBusy] = useState(false);
  // The Theme that is marked, whose own fonts the FontsField shows.
  const [theme, setTheme] = useState(initialValues.theme as Theme);
  const { state, submit, save } = useSave(
    (previous: SettingsFormState | null, formData: FormData) => {
      if (logo) formData.set("image", logo);
      else if (logo === null) formData.set("removeImage", "on");
      if (banner) formData.set("bannerImage", banner);
      else if (banner === null) formData.set("removeBannerImage", "on");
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
          hint="אם למוצר שנבחר אין תמונה או שהוא אזל מהמלאי, יופיע במקומו המוצר האחרון שעלה ואפשר לקנות. כשמוצג באנר משלכם, הוא מופיע במקום המוצר. בערכת העיצוב ״קטלוג״ אין תמונה גדולה של מוצר."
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
      <FormSection title="רשימות המוצרים">
        <ProductDisplayFields values={values} errors={errors} />
      </FormSection>
      <FormSection title="באנר בראש עמוד הבית">
        <fieldset aria-label="באנר בראש עמוד הבית" className={styles.choices}>
          <label className={styles.checkbox}>
            <input
              type="checkbox"
              name="bannerEnabled"
              // Applies the choice again after React clears the form.
              key={values.bannerEnabled}
              defaultChecked={!!values.bannerEnabled}
              aria-describedby="banner-hint"
            />
            להציג באנר משלי בראש עמוד הבית
          </label>
          <p id="banner-hint" className={styles.hint}>
            הבאנר מופיע במקום המוצר הגדול, ובערכת העיצוב ״קטלוג״ מעל המבצעים. כשהתיבה לא מסומנת הבאנר
            לא מופיע, והתוכן נשמר כאן לפעם הבאה.
          </p>
          <ImageField
            texts={{
              label: "תמונת הבאנר",
              title: "תמונת הבאנר",
              add: "הוספת תמונה לבאנר",
              edit: "עריכת תמונת הבאנר",
              hint: "כדאי תמונה לרוחב, ברוחב 1600 פיקסלים לפחות, בלי כיתוב ועם העיקר במרכז. הקצוות נחתכים לפי גודל המסך.",
            }}
            savedUrl={savedBannerUrl}
            picked={banner}
            onPick={setBanner}
            busy={bannerBusy}
            onBusy={setBannerBusy}
            error={errors?.bannerImage}
          />
          <Field label="כותרת הבאנר" error={errors?.bannerTitle}>
            {(props) => <input {...props} name="bannerTitle" defaultValue={values.bannerTitle} />}
          </Field>
          <Field
            label="טקסט הבאנר (לא חובה)"
            hint="משפט או שניים. ירידות שורה נשמרות."
            error={errors?.bannerText}
          >
            {(props) => (
              <textarea {...props} name="bannerText" rows={3} defaultValue={values.bannerText} />
            )}
          </Field>
          <Field
            label="הכיתוב על הכפתור (לא חובה)"
            hint="למשל ״לקולקציה החדשה״. אם השדה ריק, אין כפתור."
            error={errors?.bannerButton}
          >
            {(props) => <input {...props} name="bannerButton" defaultValue={values.bannerButton} />}
          </Field>
          <Field
            label="לאן הכפתור מוביל"
            hint="אם המוצר או הקטגוריה יימחקו, הכפתור יוביל לכל המוצרים."
            error={errors?.bannerLink}
          >
            {(props) => (
              <select
                {...props}
                // Applies the choice again after React clears the form.
                key={values.bannerLink}
                name="bannerLink"
                defaultValue={values.bannerLink}
              >
                <option value="">כל המוצרים</option>
                {categories.length > 0 && (
                  <optgroup label="קטגוריות">
                    {categories.map(({ id, name }) => (
                      <option key={id} value={bannerLinkValue(null, id)}>
                        {name}
                      </option>
                    ))}
                  </optgroup>
                )}
                {products.length > 0 && (
                  <optgroup label="מוצרים">
                    {products.map(({ id, name }) => (
                      <option key={id} value={bannerLinkValue(id, null)}>
                        {name}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            )}
          </Field>
        </fieldset>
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
        <SaveButton
          save={save}
          extra={[describeImage(logo, savedLogoUrl), describeImage(banner, savedBannerUrl)]}
          busy={logoBusy || bannerBusy}
        >
          שמירת ההגדרות
        </SaveButton>
      </SaveBar>
    </form>
  );
}
