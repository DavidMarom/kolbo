"use server";

import { revalidatePath } from "next/cache";
import { notFound, redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import {
  parseShippingMethod,
  readShippingMethodForm,
  type ShippingMethodFormErrors,
  type ShippingMethodFormValues,
} from "@/checkout/shipping-input";
import {
  createShippingMethod,
  deleteShippingMethod,
  moveShippingMethod,
  updateShippingMethod,
} from "@/checkout/shipping-methods";

export type ShippingMethodFormState = {
  values: ShippingMethodFormValues;
  errors: ShippingMethodFormErrors;
};

/** Changes the Shipping Method with this id, or adds one if the id is null. */
export async function saveShippingMethod(
  id: string | null,
  _previous: ShippingMethodFormState | null,
  formData: FormData,
): Promise<ShippingMethodFormState> {
  await requireMerchant();
  const values = readShippingMethodForm(formData);
  const { input, errors } = parseShippingMethod(values);
  if (errors) return { values, errors };

  if (id === null) {
    const method = await createShippingMethod(input);
    redirect(`/admin/shipping?added=${method.id}`);
  }
  if (!(await updateShippingMethod(id, input))) notFound();
  redirect(`/admin/shipping?updated=${id}`);
}

export async function reorderShippingMethod(id: string, direction: "up" | "down") {
  await requireMerchant();
  await moveShippingMethod(id, direction);
  revalidatePath("/admin/shipping");
}

export async function removeShippingMethod(id: string) {
  await requireMerchant();
  await deleteShippingMethod(id);
  redirect("/admin/shipping?deleted=1");
}
