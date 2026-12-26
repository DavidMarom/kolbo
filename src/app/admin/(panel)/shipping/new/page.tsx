import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { saveShippingMethod } from "../actions";
import { ShippingMethodForm } from "../shipping-method-form";

export const metadata: Metadata = { title: "הוספת שיטת משלוח" };

export default async function NewShippingMethodPage() {
  await requireMerchant();
  return (
    <>
      <h1>הוספת שיטת משלוח</h1>
      <ShippingMethodForm action={saveShippingMethod.bind(null, null)} />
    </>
  );
}
