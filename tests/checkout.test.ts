import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, test } from "vitest";
import { loadCart } from "@/cart/cart";
import { createProduct, deleteProduct, findProduct } from "@/catalog/products";
import { saveOptions, updateVariants } from "@/catalog/variants";
import {
  parseCheckout,
  parsePhone,
  parseTaxId,
  type CheckoutDetails,
  type CheckoutFormValues,
} from "@/checkout/checkout-input";
import { findPendingOrder, savePendingOrder } from "@/checkout/orders";
import { parseShippingMethod } from "@/checkout/shipping-input";
import {
  createShippingMethod,
  deleteShippingMethod,
  findShippingMethod,
  listShippingMethods,
  moveShippingMethod,
  updateShippingMethod,
} from "@/checkout/shipping-methods";
import { shippingPrice } from "@/checkout/shipping-price";
import { getDb } from "@/db";
import { orderLines, orders } from "@/db/schema";
import { resetDb } from "./db";

test.each([
  ["050-123-4567", "0501234567"],
  ["+972 50 123 4567", "0501234567"],
  ["+972 (0)50-1234567", "0501234567"],
  ["972501234567", "0501234567"],
  ["00972-4-8123456", "048123456"],
  ["077-1234567", "0771234567"],
  ["04-8123456", "048123456"],
  ["050-123-456", undefined],
  ["04-81234567", undefined],
  ["+1 212 555 0100", undefined],
  ["", undefined],
])("parsePhone(%j) is %j", (input, phone) => {
  expect(parsePhone(input)).toBe(phone);
});

test.each([
  ["123456782", "123456782"],
  ["12345-6782", "123456782"],
  ["12344", "000012344"],
  ["123456789", undefined],
  ["000000000", undefined],
  ["1234567820", undefined],
  ["abc", undefined],
])("parseTaxId(%j) is %j", (input, id) => {
  expect(parseTaxId(input)).toBe(id);
});

test("shipping is free only above the amount, and never if there is none", () => {
  const method = { price: 3000, freeAbove: 20000 };
  expect(shippingPrice(method, 20000)).toBe(3000);
  expect(shippingPrice(method, 20001)).toBe(0);
  expect(shippingPrice({ price: 3000, freeAbove: null }, 999999)).toBe(3000);
});

test("parseShippingMethod reads the amounts and reports wrong fields", () => {
  const values = { name: "שליח", price: "29.90", freeAbove: "", isSelfPickup: false };
  expect(parseShippingMethod(values).input).toEqual({
    name: "שליח",
    price: 2990,
    freeAbove: null,
    isSelfPickup: false,
  });
  expect(parseShippingMethod({ ...values, freeAbove: "300" }).input?.freeAbove).toBe(30000);
  expect(
    Object.keys(
      parseShippingMethod({ name: "", price: "", freeAbove: "הרבה", isSelfPickup: false }).errors!,
    ),
  ).toEqual(["name", "price", "freeAbove"]);
});

describe("parseCheckout", () => {
  const methods = [
    { id: "courier", isSelfPickup: false },
    { id: "pickup", isSelfPickup: true },
  ];
  const empty: CheckoutFormValues = {
    shippingMethodId: "",
    name: "",
    phone: "",
    email: "",
    city: "",
    street: "",
    addressDetails: "",
    postalCode: "",
    taxId: "",
    note: "",
  };
  const contact = { name: "ישראל ישראלי", phone: "050-1234567", email: "a@example.com" };
  const errorsOf = (values: Partial<CheckoutFormValues>) =>
    Object.keys(parseCheckout({ ...empty, ...values }, methods).errors ?? {});

  it("requires contact details, and an address only for delivery", () => {
    expect(errorsOf({})).toEqual(["shippingMethodId", "name", "phone", "email"]);
    expect(errorsOf({ ...contact, shippingMethodId: "deleted" })).toEqual(["shippingMethodId"]);
    expect(errorsOf({ ...contact, shippingMethodId: "courier" })).toEqual(["city", "street"]);
    expect(errorsOf({ ...contact, shippingMethodId: "pickup" })).toEqual([]);
  });

  it("ignores an address that was typed before choosing self-pickup", () => {
    const { details } = parseCheckout(
      {
        ...empty,
        ...contact,
        shippingMethodId: "pickup",
        city: "א".repeat(500),
        street: "הרצל 1",
        postalCode: "1",
      },
      methods,
    );
    expect(details).toMatchObject({ deliveryCity: null, deliveryStreet: null, note: null });
  });

  it("checks optional fields only when they're filled in", () => {
    expect(
      errorsOf({
        ...contact,
        shippingMethodId: "courier",
        city: "חיפה",
        street: "הרצל 1",
        postalCode: "123",
        taxId: "123456789",
        note: "א".repeat(1001),
      }),
    ).toEqual(["postalCode", "taxId", "note"]);
  });
});

describe("Shipping Methods", () => {
  beforeEach(resetDb);
  const method = (name: string) => ({ name, price: 3000, freeAbove: null, isSelfPickup: false });
  const names = async () => (await listShippingMethods()).map(({ name }) => name);

  it("are added last, moved, changed and deleted", async () => {
    const a = await createShippingMethod(method("א"));
    const b = await createShippingMethod(method("ב"));
    await createShippingMethod(method("ג"));
    await moveShippingMethod(b.id, "up");
    await moveShippingMethod(b.id, "up");
    expect(await names()).toEqual(["ב", "א", "ג"]);
    expect(await updateShippingMethod(a.id, { ...method("חדש"), isSelfPickup: true })).toBe(true);
    expect(await findShippingMethod(a.id)).toMatchObject({ name: "חדש", isSelfPickup: true });
    await deleteShippingMethod(b.id);
    expect(await names()).toEqual(["חדש", "ג"]);
    expect(await updateShippingMethod(b.id, method("ב"))).toBe(false);
    expect(await findShippingMethod("bad")).toBeUndefined();
  });
});

describe("a pending Order", () => {
  beforeEach(resetDb);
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

  async function setup() {
    const { id: productId } = (await createProduct({
      name: "חולצה",
      description: "",
      slug: undefined,
      categoryIds: [],
      variant: { price: 5000, compareAtPrice: null, outOfStock: false },
    }))!;
    await saveOptions(productId, [{ name: "מידה", values: [{ value: "S" }, { value: "M" }] }]);
    const [small, medium] = (await findProduct(productId))!.variants;
    const courier = await createShippingMethod({
      name: "שליח",
      price: 3000,
      freeAbove: 12000,
      isSelfPickup: false,
    });
    const cartOf = (s: number, m: number) =>
      loadCart([
        ...(s ? [{ variantId: small!.id, quantity: s }] : []),
        ...(m ? [{ variantId: medium!.id, quantity: m }] : []),
      ]);
    return { productId, small: small!, medium: medium!, courier, cartOf };
  }

  it("keeps the names, prices and shipping as they were", async () => {
    const { productId, small, courier, cartOf } = await setup();
    const id = await savePendingOrder(undefined, await cartOf(2, 0), details, courier);
    await updateVariants(
      productId,
      new Map([[small.id, { price: 9900, compareAtPrice: null, outOfStock: false }]]),
    );
    await deleteProduct(productId);
    await deleteShippingMethod(courier.id);
    expect(await findPendingOrder(id)).toMatchObject({
      ...details,
      orderNumber: 1001,
      status: "pending_payment",
      shippingMethodId: null,
      shippingMethodName: "שליח",
      linesTotal: 10000,
      shippingPrice: 3000,
      total: 13000,
      lines: [
        {
          productName: "חולצה",
          options: [{ name: "מידה", value: "S" }],
          unitPrice: 5000,
          quantity: 2,
        },
      ],
    });
  });

  it("leaves out Out of Stock lines, also when deciding if shipping is free", async () => {
    const { productId, small, medium, courier, cartOf } = await setup();
    await updateVariants(
      productId,
      new Map([[small.id, { price: 5000, compareAtPrice: null, outOfStock: true }]]),
    );
    const id = await savePendingOrder(undefined, await cartOf(9, 1), details, courier);
    const order = (await findPendingOrder(id))!;
    expect(order).toMatchObject({ linesTotal: 5000, shippingPrice: 3000 });
    expect(order.lines.map(({ variantId }) => variantId)).toEqual([medium.id]);
  });

  it("is replaced, not repeated, when the Customer comes back", async () => {
    const { courier, cartOf } = await setup();
    const id = await savePendingOrder(undefined, await cartOf(1, 1), details, courier);
    const again = { ...details, customerName: "שם אחר" };
    expect(await savePendingOrder(id, await cartOf(0, 3), again, courier)).toBe(id);
    const order = (await findPendingOrder(id))!;
    expect(order).toMatchObject({ orderNumber: 1001, customerName: "שם אחר", total: 15000 });
    expect(order.lines).toMatchObject([{ quantity: 3 }]);
    expect(await getDb().$count(orderLines)).toBe(1);
  });

  it("is never changed once it's Paid", async () => {
    const { courier, cartOf } = await setup();
    const id = await savePendingOrder(undefined, await cartOf(1, 0), details, courier);
    await getDb()
      .update(orders)
      .set({ status: "paid", paidAt: new Date() })
      .where(eq(orders.id, id));
    expect(await findPendingOrder(id)).toBeUndefined();
    expect(await savePendingOrder(id, await cartOf(0, 1), details, courier)).not.toBe(id);
    expect(await getDb().$count(orders)).toBe(2);
    expect(await getDb().$count(orderLines, eq(orderLines.orderId, id))).toBe(1);
  });
});
