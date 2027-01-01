"use server";

import { loadCart } from "@/cart/cart";
import { readCartCookie, writeCartCookie, writeCouponCookie } from "@/cart/cookie";
import {
  addLine,
  MAX_LINES,
  MAX_QUANTITY,
  parseQuantity,
  removeLine,
  setQuantity,
  type CartLine,
} from "@/cart/lines";
import { applyCoupon } from "@/coupons/coupons";
import { isUuid } from "@/db/uuid";

/** The result of adding, and the Variant it's about. */
export type AddToCartState = { variantId: string; added: boolean; message: string } | null;

/** The Cart without the Variants that were deleted from the catalog. */
async function readExistingLines(): Promise<CartLine[]> {
  const { lines } = await loadCart(await readCartCookie());
  return lines.map(({ variantId, quantity }) => ({ variantId, quantity }));
}

/** Adds one of each Add-on that the Customer marked. Its discount is worked out by loadCart(). */
async function addAddOns(before: CartLine[], formData: FormData) {
  const chosen = formData
    .getAll("addOn")
    .map((productId) => String(formData.get(`addOnVariant-${String(productId)}`)))
    .filter(isUuid);
  const { lines: found } = await loadCart(chosen.map((variantId) => ({ variantId, quantity: 1 })));
  let lines = before;
  const addedNames: string[] = [];
  const refusedNames: string[] = [];
  for (const { variantId, productName, outOfStock, maxQuantity } of found) {
    const inCart = lines.find((line) => line.variantId === variantId)?.quantity ?? 0;
    const next =
      outOfStock || inCart >= maxQuantity ? undefined : addLine(lines, { variantId, quantity: 1 });
    if (next) lines = next;
    (next ? addedNames : refusedNames).push(productName);
  }
  return { lines, addedNames, refusedNames };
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
  const added = addLine(before, { variantId, quantity });
  if (!added) return refuse(`אפשר לשים בעגלה עד ${MAX_LINES} מוצרים שונים.`);
  const withProduct = added.map((line) =>
    line.variantId === variantId
      ? { variantId, quantity: Math.min(line.quantity, variant.maxQuantity) }
      : line,
  );
  const { lines, addedNames, refusedNames } = await addAddOns(withProduct, formData);
  await writeCartCookie(lines);

  const inCart = lines.find((line) => line.variantId === variantId)!.quantity;
  const wanted = quantity + (before.find((line) => line.variantId === variantId)?.quantity ?? 0);
  const message =
    wanted > variant.maxQuantity && variant.maxQuantity < MAX_QUANTITY
      ? `במלאי יש רק ${variant.maxQuantity}, וזו הכמות שבעגלה עכשיו.`
      : wanted > MAX_QUANTITY
        ? `אפשר להזמין עד ${MAX_QUANTITY} יחידות מכל מוצר, וזו הכמות שבעגלה עכשיו.`
        : `נוסף לעגלה. הכמות בעגלה: ${inCart}.`;
  return {
    variantId,
    added: true,
    message: [
      message,
      addedNames.length > 0 && `נוסף גם: ${addedNames.join(", ")}.`,
      refusedNames.length > 0 &&
        `לא נוסף, כי אין עוד במלאי או שהעגלה מלאה: ${refusedNames.join(", ")}.`,
    ]
      .filter(Boolean)
      .join(" "),
  };
}

export async function setQuantityAction(variantId: string, quantity: number) {
  const valid = parseQuantity(String(quantity));
  if (!valid) return;
  const { lines } = await loadCart([{ variantId, quantity: valid }]);
  const allowed = lines[0]?.quantity ?? valid;
  await writeCartCookie(setQuantity(await readExistingLines(), variantId, allowed));
}

export async function removeFromCartAction(variantId: string) {
  await writeCartCookie(removeLine(await readExistingLines(), variantId));
}

/** What was typed, and why it can't be used. Null when there is nothing to fix. */
export type CouponFieldState = { code: string; problem: string } | null;

export async function applyCouponAction(
  _previous: CouponFieldState,
  formData: FormData,
): Promise<CouponFieldState> {
  const code = String(formData.get("coupon")).trim();
  if (!code) return { code, problem: "צריך להקליד קוד." };
  const { problem, ...coupon } = await applyCoupon(code, 0);
  if (problem) return { code, problem };
  await writeCouponCookie(coupon.code);
  return null;
}

export async function removeCouponAction() {
  await writeCouponCookie(null);
}
