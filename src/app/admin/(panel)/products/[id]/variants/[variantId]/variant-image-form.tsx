"use client";

import { startTransition, useState } from "react";
import styles from "../../../../../admin.module.css";
import { SaveButton, useSave } from "../../../../save-button";
import type { VariantImageFormState } from "../../../actions";
import { describeImage, ImageField, type PickedImage } from "../../../image-field";

type Props = {
  action: (
    previous: VariantImageFormState | null,
    formData: FormData,
  ) => Promise<VariantImageFormState>;
  savedImageUrl: string | undefined;
  /** The option values of this Variant, to give the image to every Variant that has one of them. */
  shareOptions: { id: string; label: string }[];
};

export function VariantImageForm({ action, savedImageUrl, shareOptions }: Props) {
  const [image, setImage] = useState<PickedImage>();
  const [imageBusy, setImageBusy] = useState(false);
  const { state, submit, save } = useSave(action);

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        const formData = new FormData(event.currentTarget);
        if (image) formData.set("image", image);
        else if (image === null) formData.set("removeImage", "on");
        startTransition(() => submit(formData));
      }}
    >
      <ImageField
        savedUrl={savedImageUrl}
        picked={image}
        onPick={setImage}
        busy={imageBusy}
        onBusy={setImageBusy}
        error={state?.error}
      />
      <fieldset className={styles.checkboxList}>
        <legend>איפה התמונה תופיע?</legend>
        {[
          { id: "", label: "רק לווריאנט הזה" },
          ...shareOptions,
          { id: "all", label: "לכל הווריאנטים של המוצר" },
        ].map(({ id, label }) => (
          <label key={id} className={styles.checkbox}>
            <input type="radio" name="shareWith" value={id} defaultChecked={id === ""} />
            {label}
          </label>
        ))}
      </fieldset>
      <SaveButton save={save} extra={describeImage(image, savedImageUrl)} busy={imageBusy}>
        שמירת התמונה
      </SaveButton>
    </form>
  );
}
