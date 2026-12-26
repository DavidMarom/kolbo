import { countVariants, parseOptions, type OptionInput } from "./option-input";

const MAX_STOCK = 999_999;
export const STOCK_ERROR = "הכמות צריכה להיות מספר שלם, 0 או יותר. שדה ריק אומר בלי הגבלה.";

/** Reads a stock that the Merchant typed. Empty means no limit, and is null. */
export function parseStock(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (!trimmed) return null;
  const stock = /^\d+$/.test(trimmed) ? Number(trimmed) : NaN;
  return stock <= MAX_STOCK ? stock : undefined;
}

export const stockToInput = (stock: number | null) => (stock === null ? "" : String(stock));

/** Identifies a combination in the Product form by its values, in the order of the options. */
export const stockKey = (values: string[]) => JSON.stringify(values);

/** What the Merchant chose in the Product form: its options, and the stock of each combination. */
export type StockInput = {
  options: OptionInput[];
  /** In the order of the combinations. Undefined where the Merchant changed nothing. */
  stocks: (number | null | undefined)[];
};

/**
 * Checks the options and stocks of the Product form, sent as JSON. A stock that the Merchant didn't
 * touch is null there, so that saving doesn't undo a sale made while the form was open.
 */
export function parseStockForm(
  optionsJson: string,
  stocksJson: string,
): { input: StockInput; error?: undefined } | { input?: undefined; error: string } {
  const { options, error } = parseOptions(optionsJson);
  if (error !== undefined) return { error };

  const texts = readStocks(stocksJson);
  if (texts.length !== countVariants(options)) {
    return { error: "הכמויות לא התקבלו. צריך לנסות לשמור שוב." };
  }
  const stocks = texts.map((text) => (text === null ? undefined : parseStock(text)));
  if (stocks.some((stock, index) => stock === undefined && texts[index] !== null)) {
    return { error: STOCK_ERROR };
  }
  return { input: { options, stocks } };
}

function readStocks(json: string): (string | null)[] {
  try {
    const parsed: unknown = JSON.parse(json);
    if (!Array.isArray(parsed)) return [];
    return parsed.map((text) => (text === null ? null : String(text)));
  } catch {
    return [];
  }
}
