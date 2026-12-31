"use client";

import Image from "next/image";
import { useId, useState, type ReactNode } from "react";
import { AddToCart } from "../cart/add-to-cart";
import store from "../store.module.css";
import type { AddOn } from "./add-ons";
import { Price, SaleBadge } from "./price";
import styles from "./products.module.css";

type PickerVariant = {
  id: string;
  price: number;
  compareAtPrice: number | null;
  outOfStock: boolean;
  maxQuantity: number;
  imageUrl: string | undefined;
  valueIds: string[];
};

type Props = {
  productName: string;
  options: { id: string; name: string; values: { id: string; value: string }[] }[];
  variants: PickerVariant[];
  /** Undefined if the Merchant didn't choose a Main Image. */
  mainImageUrl: string | undefined;
  addOns: AddOn[];
  /** What comes after the choice, such as the description. */
  children: ReactNode;
};

/** A Product: the image and price of one Variant, and a way to choose another and add it to the Cart. */
export function VariantPicker(props: Props) {
  const { productName, options, variants, mainImageUrl, addOns, children } = props;
  const groupName = useId();
  // Starts with the Main Image, unless what it shows can't be bought and something else can.
  const [selected, setSelected] = useState(() => {
    const available = variants.filter(({ outOfStock }) => !outOfStock);
    const candidates = available.length > 0 ? available : variants;
    const main = candidates.find(({ imageUrl }) => imageUrl && imageUrl === mainImageUrl);
    return (main ?? candidates[0])?.valueIds ?? [];
  });
  /** The Variant that has this value, and the selected values of the other options. */
  const withValue = (option: Props["options"][number], valueId: string) => {
    const own = new Set(option.values.map(({ id }) => id));
    const wanted = [...selected.filter((id) => !own.has(id)), valueId];
    return variants.find(({ valueIds }) => wanted.every((id) => valueIds.includes(id)));
  };
  const variant = variants.find(({ valueIds }) => selected.every((id) => valueIds.includes(id)));
  if (!variant) return null;
  // Better the Product in another color than no picture at all.
  const imageUrl =
    variant.imageUrl ?? mainImageUrl ?? variants.find(({ imageUrl }) => imageUrl)?.imageUrl;

  return (
    <div className={styles.product}>
      {imageUrl && (
        <div className={styles.productImage}>
          <Image src={imageUrl} alt={productName} fill unoptimized loading="eager" />
          {variant.compareAtPrice && <SaleBadge />}
        </div>
      )}
      <div className={styles.info}>
        <h1>{productName}</h1>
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
                      <span className={store.visuallyHidden}> (אזל מהמלאי)</span>
                    </>
                  ) : (
                    value
                  )}
                </label>
              );
            })}
          </fieldset>
        ))}
        {!variant.outOfStock && (
          <AddToCart variantId={variant.id} maxQuantity={variant.maxQuantity} addOns={addOns} />
        )}
        {children}
      </div>
    </div>
  );
}
