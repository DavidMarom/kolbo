import { and, count, desc, eq, getTableColumns, gte, inArray, isNull, or } from "drizzle-orm";
import { getDb, type Transaction } from "@/db";
import { coupons, orders } from "@/db/schema";
import { isUuid } from "@/db/uuid";
import { type CouponInput, normalizeCode } from "./coupon-input";
import { couponDiscount } from "./discount";

const israeliDay = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Jerusalem",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});
/** Today in Israel, as 2027-01-31. The server's own time zone is usually UTC. */
const today = () => israeliDay.format(new Date());

/** Coupons with the number of Paid Orders that used each. */
const selectCoupons = (db: Pick<Transaction, "select"> = getDb()) =>
  db
    .select({ ...getTableColumns(coupons), uses: count(orders.id) })
    .from(coupons)
    .leftJoin(
      orders,
      and(eq(orders.couponId, coupons.id), inArray(orders.status, ["paid", "fulfilled"])),
    )
    .groupBy(coupons.id)
    .$dynamic();

type Coupon = Awaited<ReturnType<typeof selectCoupons>>[number];
export type CouponState = "active" | "ended" | "used_up";

export function couponState({ lastDay, maxUses, uses }: Coupon): CouponState {
  if (lastDay !== null && lastDay < today()) return "ended";
  return maxUses !== null && uses >= maxUses ? "used_up" : "active";
}

/** Newest first. */
export const listCoupons = () => selectCoupons().orderBy(desc(coupons.createdAt));

export async function findCoupon(id: string): Promise<Coupon | undefined> {
  if (!isUuid(id)) return undefined;
  return (await selectCoupons().where(eq(coupons.id, id)))[0];
}

/** Returns undefined if another Coupon has this code. */
export async function createCoupon(input: CouponInput) {
  const [created] = await getDb().insert(coupons).values(input).onConflictDoNothing().returning();
  return created;
}

/** Orders keep the code and the discount they were made with. */
export async function updateCoupon(
  id: string,
  input: CouponInput,
): Promise<"updated" | "not_found" | "code_taken"> {
  if (!isUuid(id)) return "not_found";
  try {
    const updated = await getDb()
      .update(coupons)
      .set(input)
      .where(eq(coupons.id, id))
      .returning({ id: coupons.id });
    return updated.length > 0 ? "updated" : "not_found";
  } catch (error) {
    const { cause } = error as { cause?: { constraint_name?: string } };
    if (cause?.constraint_name === "coupons_code_unique") return "code_taken";
    throw error;
  }
}

/** Deletes a Coupon. Orders that used it keep its code and discount. */
export async function deleteCoupon(id: string) {
  if (!isUuid(id)) return;
  await getDb().delete(coupons).where(eq(coupons.id, id));
}

/** Whether the Cart should have a field for a code. Without Coupons, it would only send Customers looking for one. */
export async function hasCoupons(): Promise<boolean> {
  const [found] = await getDb()
    .select({ id: coupons.id })
    .from(coupons)
    .where(or(isNull(coupons.lastDay), gte(coupons.lastDay, today())))
    .limit(1);
  return !!found;
}

/** The Coupon whose code is in a Cart. */
export type CartCoupon = {
  code: string;
  /** Null when it can't be used, and then `problem` says why. */
  id: string | null;
  problem: string | null;
  /** In agorot, off the total of the Variants. */
  discount: number;
};

/** Checks a code that the Customer typed, for Variants that add up to linesTotal. */
export async function applyCoupon(text: string, linesTotal: number): Promise<CartCoupon> {
  const code = normalizeCode(text);
  const refuse = (problem: string) => ({ code, id: null, problem, discount: 0 });
  const [coupon] = await selectCoupons().where(eq(coupons.code, code));
  if (!coupon) return refuse("הקוד לא נמצא. כדאי לבדוק שהוא הוקלד נכון.");
  const state = couponState(coupon);
  if (state === "ended") return refuse("תוקף הקופון הסתיים.");
  if (state === "used_up") return refuse("הקופון כבר נוצל עד הסוף.");
  return { code, id: coupon.id, problem: null, discount: couponDiscount(coupon, linesTotal) };
}

/**
 * Whether a Paid Order with this phone number used the Coupon. Nobody checks that the number is the
 * Customer's own, so this stops only those who give the same one again. The number is as parsePhone()
 * returns it, so it doesn't matter how it was typed.
 */
export async function hasUsedCoupon(
  couponId: string,
  customerPhone: string,
  db: Pick<Transaction, "select"> = getDb(),
): Promise<boolean> {
  const [used] = await db
    .select({ id: orders.id })
    .from(orders)
    .where(
      and(
        eq(orders.couponId, couponId),
        eq(orders.customerPhone, customerPhone),
        inArray(orders.status, ["paid", "fulfilled"]),
      ),
    )
    .limit(1);
  return !!used;
}

/**
 * Whether the Coupon of an Order can still be used. Check it right before the Customer pays. Once
 * they have paid it no longer matters, so a limited Coupon can be used a few more times than its
 * limit, if several Customers pay at the same moment.
 */
export async function isOrderCouponUsable(
  {
    couponId,
    couponCode,
    customerPhone,
  }: Pick<typeof orders.$inferSelect, "couponId" | "couponCode" | "customerPhone">,
  tx?: Transaction,
): Promise<boolean> {
  if (couponCode === null) return true;
  if (couponId === null) return false; // It was deleted.
  const [coupon] = await selectCoupons(tx).where(eq(coupons.id, couponId));
  if (!coupon || couponState(coupon) !== "active") return false;
  return customerPhone === null || !(await hasUsedCoupon(couponId, customerPhone, tx));
}
