import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { findProduct } from "@/catalog/products";
import { saveProductOptions } from "../../actions";
import { OptionsForm } from "./options-form";

export const metadata: Metadata = { title: "אפשרויות המוצר" };

export default async function OptionsPage({ params }: PageProps<"/admin/products/[id]/options">) {
  await requireMerchant();
  const product = await findProduct((await params).id);
  if (!product) notFound();

  return (
    <>
      <p>
        <Link href={`/admin/products/${product.id}`}>חזרה אל {product.name}</Link>
      </p>
      <h1>אפשרויות: {product.name}</h1>
      <p>
        לכל שילוב של ערכים נוצר וריאנט עם מחיר, תמונה ומלאי משלו. למשל מידה (S, M) וצבע (אדום, כחול)
        יוצרים ארבעה וריאנטים.
      </p>
      <OptionsForm
        action={saveProductOptions.bind(null, product.id)}
        savedOptions={product.options.map(({ id, name, values }) => ({
          id,
          name,
          values: values.map(({ id, value }) => ({ id, value })),
        }))}
      />
    </>
  );
}
