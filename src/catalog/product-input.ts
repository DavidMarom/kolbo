import { parsePrice } from "./price";
import { slugify } from "./slug";

type Field = "name" | "description" | "price" | "compareAtPrice" | "slug";

export type ProductFormValues = Record<Field, string> & { outOfStock: boolean };
export type ProductFormErrors = Partial<Record<Field | "image", string>>;

export type ProductInput = {
  name: string;
  description: string;
  /** Undefined when it should be made from the name. */
  slug: string | undefined;
  price: number;
  compareAtPrice: number | null;
  outOfStock: boolean;
};

export function readProductForm(formData: FormData): ProductFormValues {
  const text = (field: Field) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    name: text("name"),
    description: text("description"),
    price: text("price"),
    compareAtPrice: text("compareAtPrice"),
    slug: text("slug"),
    outOfStock: formData.get("outOfStock") === "on",
  };
}

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parseProduct(
  values: ProductFormValues,
): { input: ProductInput; errors?: undefined } | { input?: undefined; errors: ProductFormErrors } {
  const errors: ProductFormErrors = {};

  if (!values.name) errors.name = "צריך למלא שם מוצר.";
  else if (values.name.length > 200) errors.name = "שם המוצר יכול להכיל עד 200 תווים.";

  const price = parsePrice(values.price);
  if (price === undefined) errors.price = "צריך למלא מחיר בשקלים, למשל 49.90.";

  const compareAtPrice = values.compareAtPrice ? parsePrice(values.compareAtPrice) : null;
  if (compareAtPrice === undefined) {
    errors.compareAtPrice = "צריך למלא מחיר בשקלים, למשל 69.90, או להשאיר ריק.";
  } else if (compareAtPrice !== null && price !== undefined && compareAtPrice <= price) {
    errors.compareAtPrice = "המחיר לפני ההנחה צריך להיות גבוה מהמחיר.";
  }

  const slug = values.slug ? slugify(values.slug) : undefined;
  if (slug === "") errors.slug = "הכתובת צריכה להכיל אותיות או מספרים.";

  if (price === undefined || compareAtPrice === undefined || Object.keys(errors).length > 0) {
    return { errors };
  }
  const { name, description, outOfStock } = values;
  return { input: { name, description, slug, price, compareAtPrice, outOfStock } };
}
