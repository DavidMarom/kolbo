import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { priceToInput } from "@/catalog/price";
import { findShippingMethod } from "@/checkout/shipping-methods";
import styles from "../../../admin.module.css";
import { saveShippingMethod } from "../actions";
import { ShippingMethodForm } from "../shipping-method-form";

export const metadata: Metadata = { title: "עריכת שיטת משלוח" };

export default async function EditShippingMethodPage({
  params,
}: PageProps<"/admin/shipping/[id]">) {
  await requireMerchant();
  const method = await findShippingMethod((await params).id);
  if (!method) notFound();

  return (
    <>
      <div className={styles.titleRow}>
        <h1>עריכת שיטת משלוח</h1>
        <Link href={`/admin/shipping/${method.id}/delete`} className={styles.danger}>
          מחיקת שיטת המשלוח
        </Link>
      </div>
      <ShippingMethodForm
        action={saveShippingMethod.bind(null, method.id)}
        initialValues={{
          name: method.name,
          price: priceToInput(method.price),
          freeAbove: method.freeAbove === null ? "" : priceToInput(method.freeAbove),
          isSelfPickup: method.isSelfPickup,
        }}
      />
    </>
  );
}
