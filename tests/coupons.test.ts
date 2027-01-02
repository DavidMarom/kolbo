import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, test, vi } from "vitest";
import { loadCart } from "@/cart/cart";
import { createProduct, findProduct } from "@/catalog/products";
import type { CheckoutDetails } from "@/checkout/checkout-input";
import { findPendingOrder, savePendingOrder } from "@/checkout/orders";
import { createShippingMethod } from "@/checkout/shipping-methods";
import { type CouponFormValues, type CouponInput, parseCoupon } from "@/coupons/coupon-input";
import {
  applyCoupon,
  couponState,
  createCoupon,
  deleteCoupon,
  findCoupon,
  hasCoupons,
  hasUsedCoupon,
  isOrderCouponUsable,
  listCoupons,
  updateCoupon,
} from "@/coupons/coupons";
import { couponDiscount } from "@/coupons/discount";
import { getDb } from "@/db";
import { orders, variants } from "@/db/schema";
import { completeFreeOrder } from "@/payments/payments";
import { expectViolation, resetDb } from "./db";

const db = getDb();

test("the discount is rounded to agorot, and is never more than the Variants cost", () => {
  const percent = (discountPercent: number) => ({ discountPercent, discountAmount: null });
  const amount = (discountAmount: number) => ({ discountPercent: null, discountAmount });
  expect(couponDiscount(percent(10), 4995)).toBe(500);
  expect(couponDiscount(percent(100), 4995)).toBe(4995);
  expect(couponDiscount(amount(2000), 4995)).toBe(2000);
  expect(couponDiscount(amount(9000), 4995)).toBe(4995);
});

describe("parseCoupon", () => {
  const values: CouponFormValues = {
    code: " welcome ",
    kind: "percent",
    discount: "10",
    lastDay: "",
    maxUses: "",
  };
  const errorsOf = (changes: Partial<CouponFormValues>) =>
    Object.keys(parseCoupon({ ...values, ...changes }).errors ?? {});

  it("reads percents and shekels, with or without an end and a limit", () => {
    expect(parseCoupon(values).input).toEqual({
      code: "WELCOME",
      discountPercent: 10,
      discountAmount: null,
      lastDay: null,
      maxUses: null,
    });
    expect(
      parseCoupon({
        code: "חורף-27",
        kind: "amount",
        discount: "19.90",
        lastDay: "2027-02-28",
        maxUses: "100",
      }).input,
    ).toEqual({
      code: "חורף-27",
      discountPercent: null,
      discountAmount: 1990,
      lastDay: "2027-02-28",
      maxUses: 100,
    });
  });

  it("reports wrong fields", () => {
    expect(errorsOf({ code: "", discount: "", lastDay: "מחר", maxUses: "0" })).toEqual([
      "code",
      "discount",
      "lastDay",
      "maxUses",
    ]);
    expect(errorsOf({ code: "two words" })).toEqual(["code"]);
    expect(errorsOf({ code: "A".repeat(31) })).toEqual(["code"]);
    for (const discount of ["0", "101", "7.5"]) expect(errorsOf({ discount })).toEqual(["discount"]);
    expect(errorsOf({ kind: "amount", discount: "0" })).toEqual(["discount"]);
    expect(errorsOf({ kind: "amount", discount: "150" })).toEqual([]);
    expect(errorsOf({ lastDay: "2027-02-30" })).toEqual(["lastDay"]);
  });
});

describe("Coupons", () => {
  beforeEach(resetDb);
  const input: CouponInput = {
    code: "WELCOME",
    discountPercent: 10,
    discountAmount: null,
    lastDay: null,
    maxUses: null,
  };
  const details: CheckoutDetails = {
    customerName: "ישראל ישראלי",
    customerPhone: "0501234567",
    customerEmail: "a@example.com",
    customerTaxId: null,
    deliveryCity: "חיפה",
    deliveryStreet: "הרצל 1",
    deliveryDetails: null,
    deliveryPostalCode: null,
    note: null,
  };

  /** A Customer with one Product of 100 shekels, and shipping of 30 that is free above 95. */
  async function setup(stock: number | null = null) {
    const { id } = (await createProduct({
      name: "חולצה",
      description: "",
      slug: undefined,
      categoryIds: [],
      variant: { price: 10000, compareAtPrice: null, stock },
    }))!;
    const variantId = (await findProduct(id))!.variants[0]!.id;
    const courier = await createShippingMethod({
      name: "שליח",
      price: 3000,
      freeAbove: 9500,
      isSelfPickup: false,
    });
    const pickup = { ...courier, price: 0 };
    const order = async (code: string, method = courier, previous?: string, phone?: string) => {
      const cart = await loadCart([{ variantId, quantity: 1 }]);
      const coupon = await applyCoupon(code, cart.total);
      const customer = { ...details, customerPhone: phone ?? details.customerPhone };
      return savePendingOrder(previous, { ...cart, coupon }, customer, method);
    };
    return { variantId, courier, pickup, order };
  }
  const pay = (id: string) =>
    db.update(orders).set({ status: "paid", paidAt: new Date() }).where(eq(orders.id, id));

  it("have different codes", async () => {
    const first = (await createCoupon(input))!;
    expect(await createCoupon(input)).toBeUndefined();
    const second = (await createCoupon({ ...input, code: "SUMMER" }))!;
    expect(await updateCoupon(second.id, input)).toBe("code_taken");
    expect(await updateCoupon(first.id, { ...input, maxUses: 5 })).toBe("updated");
    expect(await findCoupon(first.id)).toMatchObject({ maxUses: 5, uses: 0 });
    await deleteCoupon(first.id);
    expect(await updateCoupon(first.id, input)).toBe("not_found");
    expect(await findCoupon("bad")).toBeUndefined();
    await expectViolation(
      db.insert(orders).values({
        ...details,
        shippingMethodName: "שליח",
        isSelfPickup: false,
        linesTotal: 1000,
        couponCode: "A",
        couponDiscount: 1001,
        shippingPrice: 1,
        total: 0,
      }),
      "orders_coupon_discount_valid",
    );
  });

  it("are found in any case, and refused with a reason", async () => {
    await createCoupon(input);
    expect(await applyCoupon(" Welcome", 5000)).toMatchObject({
      code: "WELCOME",
      problem: null,
      discount: 500,
    });
    expect(await applyCoupon("nothing", 5000)).toMatchObject({
      id: null,
      discount: 0,
      problem: expect.stringContaining("לא נמצא"),
    });
  });

  it("can be used until the end of the last day in Israel", async () => {
    await createCoupon({ ...input, lastDay: "2027-01-31" });
    vi.useFakeTimers({ toFake: ["Date"] });
    try {
      vi.setSystemTime("2027-01-31T21:59:00Z");
      expect((await applyCoupon("WELCOME", 5000)).problem).toBeNull();
      expect(await hasCoupons()).toBe(true);
      vi.setSystemTime("2027-01-31T22:00:00Z");
      expect((await applyCoupon("WELCOME", 5000)).problem).toContain("הסתיים");
      expect(await hasCoupons()).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it("lower the Order, and free shipping is decided after them", async () => {
    const { order } = await setup();
    await createCoupon(input);
    const id = await order("WELCOME");
    expect(await findPendingOrder(id)).toMatchObject({
      couponCode: "WELCOME",
      linesTotal: 10000,
      couponDiscount: 1000,
      shippingPrice: 3000,
      total: 12000,
    });
    // The Customer comes back and removes it.
    expect(await order("nothing", undefined, id)).toBe(id);
    expect(await findPendingOrder(id)).toMatchObject({
      couponId: null,
      couponCode: null,
      couponDiscount: 0,
      total: 10000,
    });
  });

  it("are used only by Paid Orders, up to the limit", async () => {
    const { order } = await setup();
    const { id } = (await createCoupon({ ...input, maxUses: 1 }))!;
    const [first, second] = [
      await order("WELCOME"),
      await order("WELCOME", undefined, undefined, "0529999999"),
    ];
    expect(await findCoupon(id)).toMatchObject({ uses: 0 });
    await pay(first);
    const used = (await findCoupon(id))!;
    expect(used.uses).toBe(1);
    expect(couponState(used)).toBe("used_up");
    expect((await applyCoupon("WELCOME", 5000)).problem).toContain("נוצל");
    expect(await isOrderCouponUsable((await findPendingOrder(second))!)).toBe(false);
  });

  it("are used once by each phone number, when its Order is Paid", async () => {
    const { pickup, order } = await setup();
    const { id } = (await createCoupon({ ...input, discountPercent: 100 }))!;
    const other = (await createCoupon({ ...input, code: "OTHER" }))!;
    const [first, second] = [await order("WELCOME", pickup), await order("WELCOME", pickup)];
    expect(await hasUsedCoupon(id, details.customerPhone)).toBe(false);
    const results = await Promise.all([first, second].map((orderId) => completeFreeOrder(orderId)));
    expect(results.sort()).toEqual([false, true]);

    expect(await hasUsedCoupon(id, details.customerPhone)).toBe(true);
    expect(await hasUsedCoupon(id, "0529999999")).toBe(false);
    expect(await hasUsedCoupon(other.id, details.customerPhone)).toBe(false);
    const again = (await findPendingOrder(await order("WELCOME", pickup)))!;
    expect(await isOrderCouponUsable(again)).toBe(false);
    expect(await isOrderCouponUsable({ ...again, customerPhone: "0529999999" })).toBe(true);
  });

  it("stay on the Orders that used them after they're deleted", async () => {
    const { order } = await setup();
    const { id } = (await createCoupon(input))!;
    const orderId = await order("WELCOME");
    await deleteCoupon(id);
    expect(await listCoupons()).toEqual([]);
    const pending = (await findPendingOrder(orderId))!;
    expect(pending).toMatchObject({ couponId: null, couponCode: "WELCOME", couponDiscount: 1000 });
    expect(await isOrderCouponUsable(pending)).toBe(false);
  });

  it("that cover the whole Order complete it without a charge, up to the limit", async () => {
    const { variantId, courier, pickup, order } = await setup(5);
    await createCoupon({ ...input, discountPercent: 100, maxUses: 1 });
    const withShipping = await order("WELCOME", courier);
    expect(await completeFreeOrder(withShipping)).toBe(false);

    const free = [
      await order("WELCOME", pickup),
      await order("WELCOME", pickup, undefined, "0529999999"),
    ];
    const results = await Promise.all(free.map((id) => completeFreeOrder(id)));
    expect(results.sort()).toEqual([false, true]);
    expect(await completeFreeOrder(free[0]!)).toBe(false);
    expect(await db.$count(orders, eq(orders.status, "paid"))).toBe(1);
    const [variant] = await db.select().from(variants).where(eq(variants.id, variantId));
    expect(variant!.stock).toBe(4);
  });
});
