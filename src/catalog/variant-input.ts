import { parsePrice } from "./price";

export type VariantFormValues = { price: string; compareAtPrice: string; outOfStock: boolean };
export type VariantFormErrors = { price?: string; compareAtPrice?: string };
export type VariantInput = { price: number; compareAtPrice: number | null; outOfStock: boolean };

/** Checks the price fields of one Variant. */
export function parseVariant(
  values: VariantFormValues,
): { input: VariantInput; errors?: undefined } | { input?: undefined; errors: VariantFormErrors } {
  const errors: VariantFormErrors = {};

  const price = parsePrice(values.price);
  if (price === undefined) errors.price = "צריך למלא מחיר בשקלים, למשל 49.90.";

  const compareAtPrice = values.compareAtPrice ? parsePrice(values.compareAtPrice) : null;
  if (compareAtPrice === undefined) {
    errors.compareAtPrice = "צריך למלא מחיר בשקלים, למשל 69.90, או להשאיר ריק.";
  } else if (compareAtPrice !== null && price !== undefined && compareAtPrice <= price) {
    errors.compareAtPrice = "המחיר לפני ההנחה צריך להיות גבוה מהמחיר.";
  }

  if (price === undefined || compareAtPrice === undefined || Object.keys(errors).length > 0) {
    return { errors };
  }
  return { input: { price, compareAtPrice, outOfStock: values.outOfStock } };
}

const variantField = (field: keyof VariantFormValues, id: string) => `${field}:${id}`;

/** Writes the rows of the Variants form in the way readVariantsForm reads them. */
export function writeVariantsForm(rows: ({ id: string } & VariantFormValues)[]): FormData {
  const formData = new FormData();
  for (const { id, price, compareAtPrice, outOfStock } of rows) {
    formData.append("variant", id);
    formData.set(variantField("price", id), price);
    formData.set(variantField("compareAtPrice", id), compareAtPrice);
    if (outOfStock) formData.set(variantField("outOfStock", id), "on");
  }
  return formData;
}

/** Reads the Variants form: what the Merchant typed for each Variant id. */
export function readVariantsForm(formData: FormData): Map<string, VariantFormValues> {
  const text = (field: keyof VariantFormValues, id: string) => {
    const value = formData.get(variantField(field, id));
    return typeof value === "string" ? value.trim() : "";
  };
  return new Map(
    formData
      .getAll("variant")
      .filter((id) => typeof id === "string")
      .map((id) => [
        id,
        {
          price: text("price", id),
          compareAtPrice: text("compareAtPrice", id),
          outOfStock: text("outOfStock", id) === "on",
        },
      ]),
  );
}
