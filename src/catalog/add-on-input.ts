import { isUuid } from "@/db/uuid";

/** An Add-on of a Product: another Product, and its discount when they're bought together. */
export type AddOnInput = { productId: string; discountPercent: number };
/** One row of the Add-ons in the Product form, as the Merchant filled it. */
export type AddOnRow = { productId: string; discountPercent: string };

export const ADD_ON_PERCENT_ERROR = "ההנחה צריכה להיות מספר שלם, מ־1 עד 100.";
export const ADD_ON_PRODUCT_ERROR = "צריך לבחור מוצר.";

/** Reads a discount that the Merchant typed, such as "20" or "20%". */
export function parsePercent(text: string): number | undefined {
  const match = /^(\d{1,3})\s*%?$/.exec(text.trim());
  const percent = match ? Number(match[1]) : 0;
  return percent >= 1 && percent <= 100 ? percent : undefined;
}

/** Checks the Add-ons of the Product form, sent as JSON. */
export function parseAddOns(
  json: string,
): { input: AddOnInput[]; error?: undefined } | { input?: undefined; error: string } {
  const input: AddOnInput[] = [];
  for (const { productId, discountPercent } of readRows(json)) {
    if (!productId && !discountPercent.trim()) continue; // A row that was added and left empty.
    if (!isUuid(productId)) return { error: ADD_ON_PRODUCT_ERROR };
    const percent = parsePercent(discountPercent);
    if (!percent) return { error: ADD_ON_PERCENT_ERROR };
    if (input.some((addOn) => addOn.productId === productId)) {
      return { error: "אותו מוצר נבחר יותר מפעם אחת." };
    }
    input.push({ productId, discountPercent: percent });
  }
  return { input };
}

function readRows(json: string): AddOnRow[] {
  const parsed: unknown = JSON.parse(json);
  if (!Array.isArray(parsed)) throw new Error("The Add-ons must be a list.");
  return parsed.map((row) => ({
    productId: String(row?.productId ?? ""),
    discountPercent: String(row?.discountPercent ?? ""),
  }));
}
