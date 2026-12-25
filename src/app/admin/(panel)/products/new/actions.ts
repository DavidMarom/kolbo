"use server";

import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import {
  parseProduct,
  readProductForm,
  type ProductFormErrors,
  type ProductFormValues,
} from "@/catalog/product-input";
import { createProduct } from "@/catalog/products";

export type ProductFormState = { values: ProductFormValues; errors: ProductFormErrors };

export async function addProduct(
  _previous: ProductFormState | null,
  formData: FormData,
): Promise<ProductFormState> {
  await requireMerchant();
  const values = readProductForm(formData);
  const { input, errors } = parseProduct(values);
  if (errors) return { values, errors };

  const product = await createProduct(input);
  if (!product) return { values, errors: { slug: "כבר יש מוצר עם הכתובת הזאת." } };
  redirect(`/admin/products?added=${product.id}`);
}
