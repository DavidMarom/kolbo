type VariantSummary = {
  price: number;
  compareAtPrice: number | null;
  outOfStock: boolean;
  imageId: string | null;
};

/**
 * What a list shows for a Product: its cheapest Variant that can be bought, or its cheapest one if
 * all are Out of Stock. `from` says that others cost more.
 */
export function summarizeVariants<T extends VariantSummary>(variants: T[]) {
  const available = variants.filter(({ outOfStock }) => !outOfStock);
  const candidates = available.length > 0 ? available : variants;
  const variant = candidates.reduce<T | undefined>(
    (cheapest, candidate) => (cheapest && cheapest.price <= candidate.price ? cheapest : candidate),
    undefined,
  );
  return {
    variant,
    from: candidates.some(({ price }) => price !== variant?.price),
    imageId: variants.find(({ imageId }) => imageId)?.imageId ?? null,
  };
}
