import { parsePrice } from "./price";
import { parseStock, STOCK_ERROR } from "./stock-input";

export type VariantFormValues = {
  price: string;
  compareAtPrice: string;
  /** Left out if the Merchant didn't change it, so that saving doesn't undo a sale made meanwhile. */
  stock?: string;
};
export type VariantFormErrors = { price?: string; compareAtPrice?: string; stock?: string };
/** A stock of null means no limit, and one left out isn't changed. */
export type VariantInput = { price: number; compareAtPrice: number | null; stock?: number | null };

/** Checks the fields of one Variant. */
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

  const stock = values.stock === undefined ? undefined : parseStock(values.stock);
  if (values.stock !== undefined && stock === undefined) errors.stock = STOCK_ERROR;

  if (price === undefined || compareAtPrice === undefined || Object.keys(errors).length > 0) {
    return { errors };
  }
  return { input: { price, compareAtPrice, stock } };
}

const variantField = (field: keyof VariantFormValues, id: string) => `${field}:${id}`;

/** Writes the rows of the Variants form in the way readVariantsForm reads them. */
export function writeVariantsForm(rows: ({ id: string } & VariantFormValues)[]): FormData {
  const formData = new FormData();
  for (const { id, price, compareAtPrice, stock } of rows) {
    formData.append("variant", id);
    formData.set(variantField("price", id), price);
    formData.set(variantField("compareAtPrice", id), compareAtPrice);
    if (stock !== undefined) formData.set(variantField("stock", id), stock);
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
          ...(formData.has(variantField("stock", id)) && { stock: text("stock", id) }),
        },
      ]),
  );
}
