const formatter = new Intl.NumberFormat("he-IL", { style: "currency", currency: "ILS" });

/** Formats an amount in agorot: 4990 is ₪49.90. */
export function formatPrice(agorot: number): string {
  return formatter.format(agorot / 100);
}

/** Writes an amount in agorot the way parsePrice reads it, for a form field: 4990 is "49.90". */
export function priceToInput(agorot: number): string {
  return (agorot / 100).toFixed(2);
}

/**
 * Parses a price in shekels, such as "49.90" or "1,299", to agorot. Returns undefined if it isn't
 * clearly a price: "49,90" is refused, because reading it as 4,990 would be a costly mistake.
 */
export function parsePrice(input: string): number | undefined {
  const match = /^(\d{1,7}|\d{1,3}(?:,\d{3}){1,2})(?:\.(\d{1,2}))?$/.exec(input.trim());
  if (!match) return undefined;
  const shekels = Number(match[1]!.replaceAll(",", ""));
  return shekels * 100 + Number((match[2] ?? "").padEnd(2, "0"));
}
