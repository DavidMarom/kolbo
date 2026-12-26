/** What a Shipping Method costs for Variants that add up to linesTotal. All in agorot. */
export function shippingPrice(
  { price, freeAbove }: { price: number; freeAbove: number | null },
  linesTotal: number,
): number {
  return freeAbove !== null && linesTotal > freeAbove ? 0 : price;
}
