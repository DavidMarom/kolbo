"use client";

import { useState, type ReactNode } from "react";
import type { AddOnRow } from "@/catalog/add-on-input";
import type { ProductFormValues } from "@/catalog/product-input";
import styles from "../../admin.module.css";
import { CheckboxList } from "../checkbox-list";
import { Field } from "../field";
import { FormSection, SaveBar } from "../long-form";
import { SaveButton, useSave } from "../save-button";
import type { ProductFormState } from "./actions";
import { AddOnFields, useAddOns } from "./add-on-fields";
import { describeImage, ImageField, type PickedImage } from "./image-field";
import { MainImageField, type ProductImage } from "./main-image-field";
import { StockFields, useStock, type SavedStock } from "./stock-fields";

type Props = {
  action: (previous: ProductFormState | null, formData: FormData) => Promise<ProductFormState>;
  /** The saved Product, when editing one. */
  initialValues?: ProductFormValues;
  savedStock?: SavedStock;
  savedImageUrl?: string;
  /** The images of the saved Product's Variants. */
  images?: ProductImage[];
  categories: { id: string; name: string }[];
  savedAddOns?: AddOnRow[];
  /** The other Products of the Store. */
  otherProducts: { id: string; name: string }[];
  /** The way to the options and Variants of the saved Product. */
  children?: ReactNode;
};

export function ProductForm(props: Props) {
  const { action, initialValues, savedStock, savedImageUrl, images = [], categories } = props;
  // Kept outside the form's own fields, which React clears after each attempt to save.
  const [image, setImage] = useState<PickedImage>();
  const [imageBusy, setImageBusy] = useState(false);
  const stock = useStock(savedStock);
  const addOns = useAddOns(props.savedAddOns);
  const { state, submit, save } = useSave(
    (previous: ProductFormState | null, formData: FormData) => {
      if (image) formData.set("image", image);
      else if (image === null) formData.set("removeImage", "on");
      stock.writeTo(formData);
      addOns.writeTo(formData);
      return action(previous, formData);
    },
  );
  const values = state?.values ?? initialValues;
  const errors = state?.errors;
  // A Product with options has its prices and images on the Variants page.
  const hasDefaultVariant = initialValues?.variant !== null;
  const variant = values?.variant;

  // noValidate: the server's messages are in Hebrew, and the browser's might not be.
  return (
    <form action={submit} noValidate className={`${styles.form} ${styles.longForm}`}>
      <FormSection title="פרטי המוצר">
        <Field label="שם המוצר" error={errors?.name}>
          {(props) => <input {...props} name="name" defaultValue={values?.name} required />}
        </Field>
        <Field label="תיאור" error={undefined}>
          {(props) => (
            <textarea {...props} name="description" rows={5} defaultValue={values?.description} />
          )}
        </Field>
        <CheckboxList
          legend="קטגוריות"
          name="categoryIds"
          items={categories}
          selected={values?.categoryIds ?? []}
          empty="עדיין אין קטגוריות. אפשר להוסיף אותן בעמוד הקטגוריות."
        />
      </FormSection>
      {(hasDefaultVariant || images.length > 1) && (
        <FormSection title={hasDefaultVariant ? "תמונה ומחיר" : "תמונה"}>
          {images.length > 1 && (
            // The key applies the choice again after React clears the form.
            <MainImageField
              key={values?.mainImageId}
              images={images}
              mainImageId={values?.mainImageId}
            />
          )}
          {hasDefaultVariant && (
            <>
              <ImageField
                savedUrl={savedImageUrl}
                picked={image}
                onPick={setImage}
                busy={imageBusy}
                onBusy={setImageBusy}
                error={errors?.image}
              />
              <Field
                label="מחיר בשקלים, כולל מע״מ"
                hint={
                  stock.options.length > 0
                    ? "המחיר והתמונה הם לכל השילובים. אחרי השמירה אפשר לשנות אותם לכל שילוב בנפרד."
                    : undefined
                }
                error={errors?.price}
              >
                {(props) => (
                  <input
                    {...props}
                    name="price"
                    inputMode="decimal"
                    dir="ltr"
                    defaultValue={variant?.price}
                    required
                  />
                )}
              </Field>
              <Field
                label="מחיר לפני הנחה (לא חובה)"
                hint="יופיע בחנות עם קו חוצה, ליד המחיר."
                error={errors?.compareAtPrice}
              >
                {(props) => (
                  <input
                    {...props}
                    name="compareAtPrice"
                    inputMode="decimal"
                    dir="ltr"
                    defaultValue={variant?.compareAtPrice}
                  />
                )}
              </Field>
            </>
          )}
        </FormSection>
      )}
      <FormSection title="צבע, מידה ומלאי">
        <StockFields stock={stock} error={errors?.options} />
        {props.children}
      </FormSection>
      <FormSection title="מוצרים נלווים וכתובת">
        <AddOnFields addOns={addOns} products={props.otherProducts} error={errors?.addOns} />
        <Field
          label="כתובת המוצר בחנות (לא חובה)"
          hint={
            initialValues
              ? "אחרי שינוי הכתובת, קישורים ישנים למוצר יפסיקו לעבוד."
              : "למשל חולצה-כחולה. אם השדה ריק, הכתובת נוצרת משם המוצר."
          }
          error={errors?.slug}
        >
          {(props) => <input {...props} name="slug" defaultValue={values?.slug} />}
        </Field>
      </FormSection>
      <SaveBar errors={errors} message="המוצר לא נשמר. יש לתקן את השדות המסומנים.">
        <SaveButton
          save={save}
          extra={[describeImage(image, savedImageUrl), stock.options]}
          busy={imageBusy}
        >
          שמירת המוצר
        </SaveButton>
      </SaveBar>
    </form>
  );
}
