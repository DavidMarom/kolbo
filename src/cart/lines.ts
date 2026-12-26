import { isUuid } from "@/db/uuid";

/** One Variant in a Cart. Its price isn't kept, so the Customer always sees the current one. */
export type CartLine = { variantId: string; quantity: number };

export const MAX_QUANTITY = 99;
/** The most of a Variant that one Customer can order, for its stock. Not for Out of Stock ones. */
export const orderLimit = (stock: number | null) => Math.min(stock || MAX_QUANTITY, MAX_QUANTITY);
/** Keeps the cookie well under the 4 KB that browsers accept. */
export const MAX_LINES = 50;

/** Reads a quantity that the Customer typed, and limits it to MAX_QUANTITY. */
export function parseQuantity(input: string): number | undefined {
  const text = input.trim();
  const quantity = /^\d+$/.test(text) ? Number(text) : 0;
  return quantity > 0 ? Math.min(quantity, MAX_QUANTITY) : undefined;
}

/** Writes a Cart as "<variant id>.<quantity>_…", which a cookie holds without any escaping. */
export function serializeLines(lines: CartLine[]): string {
  return lines.map(({ variantId, quantity }) => `${variantId}.${quantity}`).join("_");
}

/** Reads what serializeLines() wrote. Skips anything else, because the browser can send any text. */
export function parseLines(value: string): CartLine[] {
  const lines = new Map<string, CartLine>();
  for (const part of value.split("_")) {
    const [variantId = "", quantityText = ""] = part.split(".");
    const quantity = parseQuantity(quantityText);
    if (isUuid(variantId) && quantity) lines.set(variantId, { variantId, quantity });
  }
  return [...lines.values()].slice(0, MAX_LINES);
}

/** Adds to the quantity that is already in the Cart. Returns undefined if the Cart is full. */
export function addLine(lines: CartLine[], { variantId, quantity }: CartLine) {
  const current = lines.find((line) => line.variantId === variantId);
  if (current) {
    return setQuantity(lines, variantId, Math.min(current.quantity + quantity, MAX_QUANTITY));
  }
  return lines.length < MAX_LINES ? [...lines, { variantId, quantity }] : undefined;
}

/** Changes a line that is in the Cart. Doesn't bring back one that was removed in another tab. */
export function setQuantity(lines: CartLine[], variantId: string, quantity: number): CartLine[] {
  return lines.map((line) => (line.variantId === variantId ? { variantId, quantity } : line));
}

export function removeLine(lines: CartLine[], variantId: string): CartLine[] {
  return lines.filter((line) => line.variantId !== variantId);
}
