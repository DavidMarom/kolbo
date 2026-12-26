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
import { createProduct, deleteProduct, updateProduct } from "@/catalog/products";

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
    const product = await createProduct(input, image);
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
