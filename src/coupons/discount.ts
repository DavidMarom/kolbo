type Discount = { discountPercent: number | null; discountAmount: number | null };

/** What a Coupon takes off Variants that add up to linesTotal, never more than that. In agorot. */
export function couponDiscount(
  { discountPercent, discountAmount }: Discount,
  linesTotal: number,
): number {
  return discountPercent !== null
    ? Math.round((linesTotal * discountPercent) / 100)
    : Math.min(discountAmount ?? 0, linesTotal);
}
