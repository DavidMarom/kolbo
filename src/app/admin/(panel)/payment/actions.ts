"use server";

import { redirect } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import {
  deleteTranzilaSettings,
  findTranzilaConnection,
  saveTranzilaSettings,
} from "@/payments/settings";
import {
  parsePaymentForm,
  type PaymentFormErrors,
  type PaymentFormValues,
  SECRET_NEEDED,
  SECRET_NEEDED_AGAIN,
} from "@/payments/settings-input";

export type PaymentFormState = { values: PaymentFormValues; errors: PaymentFormErrors };

export async function savePaymentSettings(
  _previous: PaymentFormState | null,
  formData: FormData,
): Promise<PaymentFormState> {
  await requireMerchant();
  const { values, input, errors } = parsePaymentForm(formData);
  if (!input) return { values, errors: errors ?? {} };
  if (!(await saveTranzilaSettings(input))) {
    const isSaved = (await findTranzilaConnection())?.source === "admin";
    return { values, errors: { secret: isSaved ? SECRET_NEEDED_AGAIN : SECRET_NEEDED } };
  }
  redirect("/admin/payment?saved=1");
}

export async function removePaymentSettings() {
  await requireMerchant();
  await deleteTranzilaSettings();
  redirect("/admin/payment?deleted=1");
}
