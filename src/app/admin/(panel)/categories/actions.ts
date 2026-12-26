"use server";

import { notFound, redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireMerchant } from "@/auth/session";
import { createCategory, deleteCategory, moveCategory, updateCategory } from "@/catalog/categories";
import {
  parseCategory,
  readCategoryForm,
  type CategoryFormErrors,
  type CategoryFormValues,
} from "@/catalog/category-input";

export type CategoryFormState = { values: CategoryFormValues; errors: CategoryFormErrors };

const SLUG_TAKEN = { slug: "כבר יש קטגוריה עם הכתובת הזאת." };

/** Saves the Category form: changes the Category with this id, or adds one if the id is null. */
export async function saveCategory(
  id: string | null,
  _previous: CategoryFormState | null,
  formData: FormData,
): Promise<CategoryFormState> {
  await requireMerchant();
  const values = readCategoryForm(formData);
  const { input, errors } = parseCategory(values);
  if (errors) return { values, errors };

  if (id === null) {
    const category = await createCategory(input);
    if (!category) return { values, errors: SLUG_TAKEN };
    redirect(`/admin/categories?added=${category.id}`);
  }

  const result = await updateCategory(id, input);
  if (result === "not-found") notFound();
  if (result === "slug-taken") return { values, errors: SLUG_TAKEN };
  redirect(`/admin/categories?updated=${id}`);
}

export async function reorderCategory(id: string, direction: "up" | "down") {
  await requireMerchant();
  await moveCategory(id, direction);
  revalidatePath("/admin/categories");
}

export async function removeCategory(id: string) {
  await requireMerchant();
  await deleteCategory(id);
  redirect("/admin/categories?deleted=1");
}
