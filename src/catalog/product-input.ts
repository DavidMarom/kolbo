import { parseAddOns, type AddOnInput } from "./add-on-input";
import { slugify } from "./slug";
import { parseStockForm, type StockInput } from "./stock-input";
import {
  parseVariant,
  type VariantFormErrors,
  type VariantFormValues,
  type VariantInput,
} from "./variant-input";

export type ProductFormValues = {
  name: string;
  description: string;
  slug: string;
  categoryIds: string[];
  /** The default Variant. Null for a Product with options, which has its own Variants form. */
  variant: VariantFormValues | null;
  /** The id of the Main Image. Empty when the form doesn't offer a choice. */
  mainImageId: string;
  /** The options and stocks as JSON. Null if the Merchant didn't change them. */
  stock: { options: string; stocks: string } | null;
  /** The Add-ons as JSON. Null if the form didn't send them. */
  addOns: string | null;
};
export type ProductFormErrors = Partial<
  Record<"name" | "slug" | "image" | "options" | "addOns", string>
> &
  VariantFormErrors;

export type ProductInput = {
  name: string;
  description: string;
  /** Undefined when it should be made from the name. */
  slug: string | undefined;
  categoryIds: string[];
  variant: VariantInput | null;
  /** Undefined to keep the Main Image as it is. */
  mainImageId?: string;
  /** Undefined to keep the options and stocks as they are. */
  stock?: StockInput;
  /** Undefined to keep the Add-ons as they are. */
  addOns?: AddOnInput[];
};

export function readProductForm(formData: FormData): ProductFormValues {
  const text = (field: string) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    name: text("name"),
    description: text("description"),
    slug: text("slug"),
    categoryIds: formData.getAll("categoryIds").filter((id) => typeof id === "string"),
    variant: formData.has("price")
      ? {
          price: text("price"),
          compareAtPrice: text("compareAtPrice"),
        }
      : null,
    mainImageId: text("mainImageId"),
    stock: formData.has("options") ? { options: text("options"), stocks: text("stocks") } : null,
    addOns: formData.has("addOns") ? text("addOns") : null,
  };
}

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parseProduct(
  values: ProductFormValues,
): { input: ProductInput; errors?: undefined } | { input?: undefined; errors: ProductFormErrors } {
  const errors: ProductFormErrors = {};

  if (!values.name) errors.name = "צריך למלא שם מוצר.";
  else if (values.name.length > 200) errors.name = "שם המוצר יכול להכיל עד 200 תווים.";

  const variant = values.variant && parseVariant(values.variant);
  Object.assign(errors, variant?.errors);

  const stock = values.stock && parseStockForm(values.stock.options, values.stock.stocks);
  if (stock?.error) errors.options = stock.error;

  const addOns = values.addOns === null ? undefined : parseAddOns(values.addOns);
  if (addOns?.error) errors.addOns = addOns.error;

  const slug = values.slug ? slugify(values.slug) : undefined;
  if (slug === "") errors.slug = "הכתובת צריכה להכיל אותיות או מספרים.";

  if (Object.keys(errors).length > 0) return { errors };
  const { name, description, categoryIds } = values;
  return {
    input: {
      name,
      description,
      slug,
      categoryIds,
      variant: variant?.input ?? null,
      mainImageId: values.mainImageId || undefined,
      stock: stock?.input,
      addOns: addOns?.input,
    },
  };
}
