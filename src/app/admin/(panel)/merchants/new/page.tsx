import type { Metadata } from "next";
import { requireMerchant } from "@/auth/session";
import { MerchantForm } from "../merchant-form";

export const metadata: Metadata = { title: "הוספת מנהל" };

export default async function NewMerchantPage() {
  await requireMerchant();
  return (
    <>
      <h1>הוספת מנהל</h1>
      <MerchantForm />
    </>
  );
}
