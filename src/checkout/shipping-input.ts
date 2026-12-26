import { parsePrice } from "@/catalog/price";

export type ShippingMethodFormValues = {
  name: string;
  price: string;
  freeAbove: string;
  isSelfPickup: boolean;
};
export type ShippingMethodFormErrors = Partial<Record<"name" | "price" | "freeAbove", string>>;

export type ShippingMethodInput = {
  name: string;
  price: number;
  /** Null when it's never free. */
  freeAbove: number | null;
  isSelfPickup: boolean;
};

export function readShippingMethodForm(formData: FormData): ShippingMethodFormValues {
  const text = (field: string) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    name: text("name"),
    price: text("price"),
    freeAbove: text("freeAbove"),
    isSelfPickup: text("isSelfPickup") === "on",
  };
}

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parseShippingMethod(
  values: ShippingMethodFormValues,
):
  | { input: ShippingMethodInput; errors?: undefined }
  | { input?: undefined; errors: ShippingMethodFormErrors } {
  const errors: ShippingMethodFormErrors = {};
  if (!values.name) errors.name = "צריך למלא שם לשיטת המשלוח.";
  else if (values.name.length > 100) errors.name = "השם יכול להכיל עד 100 תווים.";

  const price = parsePrice(values.price);
  if (price === undefined) errors.price = "צריך למלא מחיר בשקלים, למשל 29.90, או 0 אם זה בחינם.";

  const freeAbove = values.freeAbove ? parsePrice(values.freeAbove) : null;
  if (freeAbove === undefined) {
    errors.freeAbove = "צריך למלא סכום בשקלים, למשל 300, או להשאיר ריק.";
  }

  if (price === undefined || freeAbove === undefined || Object.keys(errors).length > 0) {
    return { errors };
  }
  return { input: { name: values.name, price, freeAbove, isSelfPickup: values.isSelfPickup } };
}
