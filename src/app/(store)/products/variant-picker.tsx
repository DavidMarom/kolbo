"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { AddToCart } from "../cart/add-to-cart";
import { Price } from "./price";
import styles from "./products.module.css";

type PickerVariant = {
  id: string;
  price: number;
  compareAtPrice: number | null;
  outOfStock: boolean;
  imageUrl: string | undefined;
  valueIds: string[];
};

type Props = {
  productName: string;
  options: { id: string; name: string; values: { id: string; value: string }[] }[];
  variants: PickerVariant[];
};

/** Shows the image and price of one Variant, and lets the Customer choose another and add it to the Cart. */
export function VariantPicker({ productName, options, variants }: Props) {
  const groupName = useId();
  const [selected, setSelected] = useState(
    () => (variants.find(({ outOfStock }) => !outOfStock) ?? variants[0])?.valueIds ?? [],
  );
  /** The Variant that has this value, and the selected values of the other options. */
  const withValue = (option: Props["options"][number], valueId: string) => {
    const own = new Set(option.values.map(({ id }) => id));
    const wanted = [...selected.filter((id) => !own.has(id)), valueId];
    return variants.find(({ valueIds }) => wanted.every((id) => valueIds.includes(id)));
  };
  const variant = variants.find(({ valueIds }) => selected.every((id) => valueIds.includes(id)));
  if (!variant) return null;
  // Better the Product in another color than no picture at all.
  const imageUrl = variant.imageUrl ?? variants.find(({ imageUrl }) => imageUrl)?.imageUrl;

  return (
    <>
      {imageUrl && (
        <div className={`${styles.image} ${styles.productImage}`}>
          <Image src={imageUrl} alt={productName} fill unoptimized loading="eager" />
        </div>
      )}
      <div aria-live="polite" aria-atomic="true">
        <Price variant={variant} />
      </div>
      {options.map((option) => (
        <fieldset key={option.id} className={styles.option}>
          <legend>{option.name}</legend>
          {option.values.map(({ id, value }) => {
            const target = withValue(option, id);
            return (
              <label key={id} className={styles.optionValue}>
                <input
                  type="radio"
                  name={`${groupName}-${option.id}`}
                  autoComplete="off"
                  checked={selected.includes(id)}
                  onChange={() => target && setSelected(target.valueIds)}
                />
                {target?.outOfStock ? (
                  <>
                    <s>{value}</s>
                    <span className={styles.visuallyHidden}> (אזל מהמלאי)</span>
                  </>
                ) : (
                  value
                )}
              </label>
            );
          })}
        </fieldset>
      ))}
      {!variant.outOfStock && <AddToCart variantId={variant.id} />}
    </>
  );
}
