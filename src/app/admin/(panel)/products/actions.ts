"use server";

import { notFound, redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { parseImage } from "@/catalog/image-input";
import {
  parseProduct,
  readProductForm,
  type ProductFormErrors,
  type ProductFormValues,
} from "@/catalog/product-input";
import { parseOptions } from "@/catalog/option-input";
import { createProduct, deleteProduct, updateProduct } from "@/catalog/products";
import {
  parseVariant,
  readVariantsForm,
  type VariantFormErrors,
  type VariantInput,
} from "@/catalog/variant-input";
import { saveOptions, setVariantImage, updateVariants } from "@/catalog/variants";

export type ProductFormState = { values: ProductFormValues; errors: ProductFormErrors };

const SLUG_TAKEN = { slug: "כבר יש מוצר עם הכתובת הזאת." };

/** Saves the Product form: changes the Product with this id, or adds one if the id is null. */
export async function saveProduct(
  id: string | null,
  _previous: ProductFormState | null,
  formData: FormData,
): Promise<ProductFormState> {
  await requireMerchant();
  const values = readProductForm(formData);
  const { input, errors } = parseProduct(values);
  const { image, error: imageError } = await parseImage(formData);
  if (errors || imageError) {
    return { values, errors: { ...errors, ...(imageError && { image: imageError }) } };
  }

  if (id === null) {
    const { variant } = input;
    if (!variant) throw new Error("The form of a new Product always has a price.");
    const product = await createProduct({ ...input, variant }, image);
    if (!product) return { values, errors: SLUG_TAKEN };
    redirect(`/admin/products?added=${product.id}`);
  }

  const result = await updateProduct(id, input, image);
  if (result === "not-found") notFound();
  if (result === "slug-taken") return { values, errors: SLUG_TAKEN };
  redirect(`/admin/products?updated=${id}`);
}

export async function removeProduct(id: string) {
  await requireMerchant();
  await deleteProduct(id);
  redirect("/admin/products?deleted=1");
}

export type OptionsFormState = { error: string };

/** Saves the options form, and makes the Product's Variants match. */
export async function saveProductOptions(
  id: string,
  _previous: OptionsFormState | null,
  json: string,
): Promise<OptionsFormState> {
  await requireMerchant();
  const { options, error } = parseOptions(json);
  if (error !== undefined) return { error };
  if (!(await saveOptions(id, options))) notFound();
  redirect(
    options.length > 0 ? `/admin/products/${id}/variants?options=1` : `/admin/products/${id}`,
  );
}

export type VariantsFormState = { errors: Record<string, VariantFormErrors> };

/** Saves the prices and Out of Stock state of all the Variants of a Product. */
export async function saveVariants(
  id: string,
  _previous: VariantsFormState | null,
  formData: FormData,
): Promise<VariantsFormState> {
  await requireMerchant();
  const inputs = new Map<string, VariantInput>();
  const errors: VariantsFormState["errors"] = {};
  for (const [variantId, values] of readVariantsForm(formData)) {
    const result = parseVariant(values);
    if (result.errors) errors[variantId] = result.errors;
    else inputs.set(variantId, result.input);
  }
  if (Object.keys(errors).length > 0) return { errors };
  if (!(await updateVariants(id, inputs))) notFound();
  redirect(`/admin/products?updated=${id}`);
}

export type VariantImageFormState = { error: string };

export async function saveVariantImage(
  id: string,
  variantId: string,
  _previous: VariantImageFormState | null,
  formData: FormData,
): Promise<VariantImageFormState> {
  await requireMerchant();
  const { image, error } = await parseImage(formData);
  if (error !== undefined) return { error };
  const shareWith = formData.get("shareWith");
  const saved = await setVariantImage(
    id,
    variantId,
    image,
    typeof shareWith === "string" && shareWith ? shareWith : undefined,
  );
  if (!saved) notFound();
  redirect(`/admin/products/${id}/variants?image=1`);
}
