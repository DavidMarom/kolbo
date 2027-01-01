import { and, asc, eq, isNull } from "drizzle-orm";
import type { Cart } from "@/cart/cart";
import type { CartCoupon } from "@/coupons/coupons";
import { getDb } from "@/db";
import { orderLines, orders, type shippingMethods } from "@/db/schema";
import { isUuid } from "@/db/uuid";
import { isWithinPaymentTime } from "@/orders/abandon";
import type { CheckoutDetails } from "./checkout-input";
import { shippingPrice } from "./shipping-price";

const isPending = (id: string) =>
  and(
    eq(orders.id, id),
    eq(orders.status, "pending_payment"),
    isWithinPaymentTime(),
    isNull(orders.anonymizedAt),
  );

/**
 * Saves what the Customer chose as an Order that is pending payment, and returns its id. Prices are
 * fixed from here on. Out of Stock lines are left out, and so is a Coupon that
 * can't be used.
 *
 * If the Customer came back from the payment step to change something, their Order is replaced and
 * keeps its number. When payment is connected, it must make sure that the amount it charges is the
 * Order's total at that moment.
 */
export async function savePendingOrder(
  previousOrderId: string | undefined,
  cart: Pick<Cart, "lines"> & { coupon?: CartCoupon | null },
  details: CheckoutDetails,
  method: typeof shippingMethods.$inferSelect,
): Promise<string> {
  const lines = cart.lines.filter(({ outOfStock }) => !outOfStock);
  if (lines.length === 0) throw new Error("An Order needs at least one line.");
  const linesTotal = lines.reduce((sum, { lineTotal }) => sum + lineTotal, 0);
  const coupon = cart.coupon?.id ? cart.coupon : undefined;
  const couponDiscount = coupon?.discount ?? 0;
  const shipping = shippingPrice(method, linesTotal - couponDiscount);
  const values = {
    ...details,
    shippingMethodId: method.id,
    shippingMethodName: method.name,
    isSelfPickup: method.isSelfPickup,
    couponId: coupon?.id ?? null,
    couponCode: coupon?.code ?? null,
    linesTotal,
    couponDiscount,
    shippingPrice: shipping,
    total: linesTotal - couponDiscount + shipping,
  };

  return getDb().transaction(async (tx) => {
    const [replaced] =
      previousOrderId && isUuid(previousOrderId)
        ? await tx.update(orders).set(values).where(isPending(previousOrderId)).returning()
        : [];
    if (replaced) await tx.delete(orderLines).where(eq(orderLines.orderId, replaced.id));
    const order = replaced ?? (await tx.insert(orders).values(values).returning())[0]!;
    await tx.insert(orderLines).values(
      lines.map(({ variantId, productName, options, price, quantity, discount }, position) => ({
        orderId: order.id,
        variantId,
        productName,
        options,
        unitPrice: price,
        quantity,
        discount,
        position,
      })),
    );
    return order.id;
  });
}

/** An Order with its lines, or undefined if it's no longer pending payment. */
export async function findPendingOrder(id: string) {
  if (!isUuid(id)) return undefined;
  return getDb().query.orders.findFirst({
    where: isPending(id),
    with: { lines: { orderBy: asc(orderLines.position) } },
  });
}

export type PendingOrder = NonNullable<Awaited<ReturnType<typeof findPendingOrder>>>;
