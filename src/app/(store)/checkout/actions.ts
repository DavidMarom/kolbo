"use server";

import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { getCart } from "@/cart/cookie";
import {
  parseCheckout,
  readCheckoutForm,
  type CheckoutFormErrors,
  type CheckoutFormValues,
} from "@/checkout/checkout-input";
import { getPendingOrder, rememberPendingOrder } from "@/checkout/cookie";
import { savePendingOrder } from "@/checkout/orders";
import { listShippingMethods } from "@/checkout/shipping-methods";

export type CheckoutFormState = {
  values: CheckoutFormValues;
  errors: CheckoutFormErrors;
  /** The Cart isn't what the Customer saw next to the form. */
  cartChanged?: boolean;
};

export async function checkoutAction(
  _previous: CheckoutFormState | null,
  formData: FormData,
): Promise<CheckoutFormState> {
  const values = readCheckoutForm(formData);
  const [cart, shippingMethods, previous] = await Promise.all([
    getCart(),
    listShippingMethods(),
    getPendingOrder(),
  ]);
  if (cart.lines.every(({ outOfStock }) => outOfStock)) redirect("/cart");

  const { details, shippingMethod, errors } = parseCheckout(values, shippingMethods);
  const cartChanged = formData.get("cartTotal") !== String(cart.totalAfterCoupon);
  if (errors || cartChanged) {
    refresh(); // Shows the current Cart and Shipping Methods.
    return { values, errors: errors ?? {}, cartChanged };
  }

  const id = await savePendingOrder(previous?.id, cart, details, shippingMethod);
  if (id !== previous?.id) await rememberPendingOrder(id);
  redirect("/checkout/payment");
}
