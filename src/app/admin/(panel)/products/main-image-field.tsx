import Image from "next/image";
import { useId } from "react";
import styles from "../../admin.module.css";

export type ProductImage = { id: string; name: string; url: string };

type Props = { images: ProductImage[]; mainImageId: string | undefined };

/** The choice of the Main Image, out of the images of the Product's Variants. */
export function MainImageField({ images, mainImageId }: Props) {
  const id = useId();
  return (
    <fieldset
      id="main-image"
      role="radiogroup"
      className={styles.mainImages}
      aria-describedby={`${id}-hint`}
    >
      <legend>תמונה ראשית</legend>
      <p id={`${id}-hint`} className={styles.hint}>
        תופיע בעמוד הבית וברשימות המוצרים, ותוצג ראשונה בעמוד המוצר.
      </p>
      {images.map((image) => (
        <label key={image.id} className={styles.theme}>
          <span className={styles.imageChoice}>
            <Image src={image.url} alt="" fill unoptimized />
          </span>
          <span className={styles.themeName}>
            <input
              type="radio"
              name="mainImageId"
              value={image.id}
              defaultChecked={image.id === mainImageId}
            />
            {image.name}
          </span>
        </label>
      ))}
    </fieldset>
  );
}
