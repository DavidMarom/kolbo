import Image from "next/image";
import Link from "next/link";
import { formatPrice } from "@/catalog/price";
import store from "../store.module.css";
import styles from "./products.module.css";

export type AddOn = {
  productId: string;
  name: string;
  slug: string;
  discountPercent: number;
  imageUrl: string | undefined;
  variants: { id: string; name: string; price: number; discountedPrice: number }[];
};

/**
 * The Add-ons of a Product, to choose from before adding it to the Cart. The fields belong to the
 * form around them, and keep no state, because React clears them after each time it's sent.
 */
export function AddOns({ addOns }: { addOns: AddOn[] }) {
  return (
    <fieldset className={styles.addOns}>
      <legend>קונים יחד ומקבלים הנחה</legend>
      {addOns.map((addOn) => {
        const { productId, name, slug, discountPercent, imageUrl, variants } = addOn;
        const [first] = variants;
        const cheapest = variants.reduce((a, b) => (b.price < a.price ? b : a), first!);
        const samePrice = variants.every(({ price }) => price === first!.price);
        return (
          <div key={productId} className={styles.addOn}>
            <label className={styles.addOnChoice}>
              <input type="checkbox" name="addOn" value={productId} autoComplete="off" />
              <span className={styles.addOnImage}>
                {/* No alt text, because the Product's name is right next to it. */}
                {imageUrl && <Image src={imageUrl} alt="" fill unoptimized />}
              </span>
              <span>
                {name}
                <span className={styles.price}>
                  {!samePrice && <span>החל מ־</span>}
                  <span className={store.visuallyHidden}>מחיר בקנייה יחד: </span>
                  <strong>{formatPrice(cheapest.discountedPrice)}</strong>
                  <span className={store.visuallyHidden}>מחיר רגיל: </span>
                  <del>{formatPrice(cheapest.price)}</del>
                  <span className={styles.addOnPercent}>{discountPercent}% הנחה</span>
                </span>
              </span>
            </label>
            {first!.name === "" ? (
              <input type="hidden" name={`addOnVariant-${productId}`} value={first!.id} />
            ) : (
              <select
                name={`addOnVariant-${productId}`}
                aria-label={`בחירה: ${name}`}
                autoComplete="off"
                className={styles.addOnVariant}
              >
                {variants.map(({ id, name, discountedPrice }) => (
                  <option key={id} value={id}>
                    {samePrice ? name : `${name}, ${formatPrice(discountedPrice)}`}
                  </option>
                ))}
              </select>
            )}
            <Link href={`/products/${slug}`} aria-label={`פרטים על ${name}`}>
              פרטים
            </Link>
          </div>
        );
      })}
    </fieldset>
  );
}
