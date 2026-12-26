"use server";

import { loadCart } from "@/cart/cart";
import { readCartCookie, writeCartCookie } from "@/cart/cookie";
import {
  addLine,
  MAX_LINES,
  MAX_QUANTITY,
  parseQuantity,
  removeLine,
  setQuantity,
  type CartLine,
} from "@/cart/lines";
import { isUuid } from "@/db/uuid";

/** The result of adding, and the Variant it's about. */
export type AddToCartState = { variantId: string; added: boolean; message: string } | null;

/** The Cart without the Variants that were deleted from the catalog. */
async function readExistingLines(): Promise<CartLine[]> {
  const { lines } = await loadCart(await readCartCookie());
  return lines.map(({ variantId, quantity }) => ({ variantId, quantity }));
}

export async function addToCartAction(
  _previous: AddToCartState,
  formData: FormData,
): Promise<AddToCartState> {
  const variantId = String(formData.get("variantId"));
  const refuse = (message: string) => ({ variantId, added: false, message });

  const quantity = parseQuantity(String(formData.get("quantity")));
  if (!quantity) return refuse("הכמות צריכה להיות מספר שלם, 1 לפחות.");
  const [variant] = isUuid(variantId) ? (await loadCart([{ variantId, quantity }])).lines : [];
  if (!variant) return refuse("המוצר הזה כבר לא נמכר בחנות.");
  if (variant.outOfStock) return refuse("המוצר אזל מהמלאי בינתיים, ולכן לא נוסף לעגלה.");

  const before = await readExistingLines();
  const lines = addLine(before, { variantId, quantity });
  if (!lines) return refuse(`אפשר לשים בעגלה עד ${MAX_LINES} מוצרים שונים.`);
  await writeCartCookie(lines);

  const inCart = lines.find((line) => line.variantId === variantId)!.quantity;
  const wanted = quantity + (before.find((line) => line.variantId === variantId)?.quantity ?? 0);
  return {
    variantId,
    added: true,
    message:
      wanted > MAX_QUANTITY
        ? `אפשר להזמין עד ${MAX_QUANTITY} יחידות מכל מוצר, וזו הכמות שבעגלה עכשיו.`
        : `נוסף לעגלה. הכמות בעגלה: ${inCart}.`,
  };
}

export async function setQuantityAction(variantId: string, quantity: number) {
  const valid = parseQuantity(String(quantity));
  if (valid) await writeCartCookie(setQuantity(await readExistingLines(), variantId, valid));
}

export async function removeFromCartAction(variantId: string) {
  await writeCartCookie(removeLine(await readExistingLines(), variantId));
}
