import { slugify } from "./slug";

export type CategoryFormValues = { name: string; slug: string; productIds: string[] };
export type CategoryFormErrors = Partial<Record<"name" | "slug", string>>;

export type CategoryInput = {
  name: string;
  /** Undefined when it should be made from the name. */
  slug: string | undefined;
  productIds: string[];
};

export function readCategoryForm(formData: FormData): CategoryFormValues {
  const text = (field: string) => {
    const value = formData.get(field);
    return typeof value === "string" ? value.trim() : "";
  };
  return {
    name: text("name"),
    slug: text("slug"),
    productIds: formData.getAll("productIds").filter((id) => typeof id === "string"),
  };
}

/** Checks what the Merchant typed. Returns either the input or an error for each wrong field. */
export function parseCategory(
  values: CategoryFormValues,
):
  { input: CategoryInput; errors?: undefined } | { input?: undefined; errors: CategoryFormErrors } {
  const errors: CategoryFormErrors = {};
  if (!values.name) errors.name = "צריך למלא שם קטגוריה.";
  else if (values.name.length > 100) errors.name = "שם הקטגוריה יכול להכיל עד 100 תווים.";
  const slug = values.slug ? slugify(values.slug) : undefined;
  if (slug === "") errors.slug = "הכתובת צריכה להכיל אותיות או מספרים.";
  if (Object.keys(errors).length > 0) return { errors };
  return { input: { name: values.name, slug, productIds: values.productIds } };
}
