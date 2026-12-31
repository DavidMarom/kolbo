import { addOnDiscount } from "@/catalog/add-ons";

type Line = { variantId: string; productId: string; price: number; quantity: number };
type AddOn = { productId: string; addOnProductId: string; discountPercent: number };
export type LineDiscount = {
  /** Off the whole line, in agorot. */
  discount: number;
  /** How many of the line's units got one. */
  discountedQuantity: number;
};

/**
 * The discounts of the Add-ons in a Cart, by Variant id. Each unit of a Product gives its discount
 * to one unit of each of its Add-ons. When there are fewer discounts than units, the Customer gets
 * the best of them: the largest discounts go to the most expensive units.
 *
 * Give it only lines that can be bought, so that an Out of Stock Product discounts nothing.
 */
export function addOnDiscounts(lines: Line[], addOns: AddOn[]): Map<string, LineDiscount> {
  const result = new Map<string, LineDiscount>();
  const linesOf = (productId: string) => lines.filter((line) => line.productId === productId);

  for (const addOnProductId of new Set(addOns.map((addOn) => addOn.addOnProductId))) {
    const units = linesOf(addOnProductId)
      .flatMap((line) => Array.from({ length: line.quantity }, () => line))
      .sort((a, b) => b.price - a.price);
    const percents = addOns
      .filter((addOn) => addOn.addOnProductId === addOnProductId)
      .flatMap(({ productId, discountPercent }) => {
        const bought = linesOf(productId).reduce((sum, { quantity }) => sum + quantity, 0);
        return Array.from({ length: bought }, () => discountPercent);
      })
      .sort((a, b) => b - a);
    units.slice(0, percents.length).forEach(({ variantId, price }, index) => {
      const current = result.get(variantId) ?? { discount: 0, discountedQuantity: 0 };
      result.set(variantId, {
        discount: current.discount + addOnDiscount(price, percents[index]!),
        discountedQuantity: current.discountedQuantity + 1,
      });
    });
  }
  return result;
}
