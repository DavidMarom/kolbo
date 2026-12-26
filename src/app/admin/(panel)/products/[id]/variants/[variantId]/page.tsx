import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireMerchant } from "@/auth/session";
import { imageUrl } from "@/catalog/images";
import { findProduct } from "@/catalog/products";
import { variantName } from "@/catalog/variants";
import { saveVariantImage } from "../../../actions";
import { VariantImageForm } from "./variant-image-form";

export const metadata: Metadata = { title: "תמונת וריאנט" };

export default async function VariantImagePage({
  params,
}: PageProps<"/admin/products/[id]/variants/[variantId]">) {
  await requireMerchant();
  const { id, variantId } = await params;
  const product = await findProduct(id);
  const variant = product?.variants.find((variant) => variant.id === variantId);
  if (!product || !variant) notFound();

  const valueIds = new Set(variant.optionValues.map(({ optionValueId }) => optionValueId));
  // With one option, no other Variant has the same value.
  const shared = product.options.length < 2 ? [] : product.options;
  return (
    <>
      <p>
        <Link href={`/admin/products/${id}/variants`}>חזרה לווריאנטים</Link>
      </p>
      <h1>
        תמונה: {product.name}, {variantName(product, variant)}
      </h1>
      <VariantImageForm
        action={saveVariantImage.bind(null, id, variantId)}
        savedImageUrl={variant.imageId ? imageUrl(variant.imageId) : undefined}
        shareOptions={shared.flatMap(({ name, values }) =>
          values
            .filter(({ id }) => valueIds.has(id))
            .map(({ id, value }) => ({ id, label: `לכל הווריאנטים עם ${name}: ${value}` })),
        )}
      />
    </>
  );
}
