/** What a Shipping Method costs for Variants that cost this much after every discount. In agorot. */
export function shippingPrice(
  { price, freeAbove }: { price: number; freeAbove: number | null },
  paidForLines: number,
): number {
  return freeAbove !== null && paidForLines > freeAbove ? 0 : price;
}
