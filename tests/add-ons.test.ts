import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it, test } from "vitest";
import { addOnDiscounts } from "@/cart/add-on-discounts";
import { loadCart } from "@/cart/cart";
import { parseAddOns, parsePercent } from "@/catalog/add-on-input";
import { listAvailableAddOns } from "@/catalog/add-ons";
import { createProduct, deleteProduct, findProduct, updateProduct } from "@/catalog/products";
import { saveOptions, updateVariants } from "@/catalog/variants";
import { findPendingOrder, savePendingOrder } from "@/checkout/orders";
import { createShippingMethod } from "@/checkout/shipping-methods";
import { getDb } from "@/db";
import { productAddOns } from "@/db/schema";
import { orderLineTotal } from "@/orders/line-total";
import { expectViolation, resetDb } from "./db";

test.each([
  ["20", 20],
  [" 5 % ", 5],
  ["100", 100],
  ["0", undefined],
  ["101", undefined],
  ["12.5", undefined],
  ["-5", undefined],
  ["", undefined],
])("parsePercent(%j) is %j", (text, percent) => {
  expect(parsePercent(text)).toBe(percent);
});

test("parseAddOns skips empty rows and refuses wrong ones", () => {
  const productId = crypto.randomUUID();
  const parse = (...rows: [string, string][]) =>
    parseAddOns(
      JSON.stringify(rows.map(([productId, discountPercent]) => ({ productId, discountPercent }))),
    );
  expect(parse([productId, "20"], ["", " "]).input).toEqual([{ productId, discountPercent: 20 }]);
  expect(parse(["", "20"]).error).toBeDefined();
  expect(parse([productId, ""]).error).toBeDefined();
  expect(parse([productId, "20"], [productId, "30"]).error).toBeDefined();
});

describe("addOnDiscounts", () => {
  const line = (productId: string, price: number, quantity: number, variantId = productId) => ({
    productId,
    variantId,
    price,
    quantity,
  });
  const addOn = (productId: string, addOnProductId: string, discountPercent: number) => ({
    productId,
    addOnProductId,
    discountPercent,
  });

  it("discounts one unit for each unit of the Product", () => {
    const discounts = addOnDiscounts(
      [line("phone", 100000, 2), line("case", 5000, 3), line("cable", 3000, 1)],
      [addOn("phone", "case", 20), addOn("phone", "cable", 10)],
    );
    expect(Object.fromEntries(discounts)).toEqual({
      case: { discount: 2000, discountedQuantity: 2 },
      cable: { discount: 300, discountedQuantity: 1 },
    });
  });

  it("uses the largest discounts first, on the most expensive units", () => {
    const discounts = addOnDiscounts(
      [
        line("phone", 100000, 1),
        line("tablet", 200000, 1),
        line("case", 1000, 5, "cheap"),
        line("case", 5000, 1, "leather"),
      ],
      [addOn("phone", "case", 10), addOn("tablet", "case", 50)],
    );
    expect(Object.fromEntries(discounts)).toEqual({
      leather: { discount: 2500, discountedQuantity: 1 },
      cheap: { discount: 100, discountedQuantity: 1 },
    });
  });

  it("rounds each unit to whole agorot, and never goes below zero", () => {
    const lines = [line("phone", 100, 2), line("case", 333, 2)];
    expect(addOnDiscounts(lines, [addOn("phone", "case", 15)]).get("case")!.discount).toBe(100);
    expect(addOnDiscounts(lines, [addOn("phone", "case", 100)]).get("case")!.discount).toBe(666);
  });
});

describe("Add-ons of a Product", () => {
  beforeEach(resetDb);

  const input = (name: string, price: number) => ({
    name,
    description: "",
    slug: undefined,
    categoryIds: [],
    variant: { price, compareAtPrice: null },
  });
  const add = async (name: string, price: number) => (await createProduct(input(name, price)))!.id;
  const variantOf = async (id: string) => (await findProduct(id))!.variants[0]!.id;

  async function phoneWithCase() {
    const caseId = await add("כיסוי", 5000);
    const phone = await createProduct({
      ...input("טלפון", 100000),
      addOns: [{ productId: caseId, discountPercent: 20 }],
    });
    return { phoneId: phone!.id, caseId };
  }

  it("are saved in order, replaced, and kept when the form didn't send them", async () => {
    const { phoneId, caseId } = await phoneWithCase();
    const cableId = await add("כבל", 3000);
    const addOns = [
      { productId: cableId, discountPercent: 5 },
      { productId: caseId, discountPercent: 30 },
      // Itself, and one that was deleted meanwhile.
      { productId: phoneId, discountPercent: 30 },
      { productId: crypto.randomUUID(), discountPercent: 30 },
    ];
    await updateProduct(phoneId, { ...input("טלפון", 100000), addOns });
    await updateProduct(phoneId, input("טלפון", 100000));
    expect((await findProduct(phoneId))!.addOns).toMatchObject([
      { addOnProductId: cableId, discountPercent: 5 },
      { addOnProductId: caseId, discountPercent: 30 },
    ]);
    await updateProduct(phoneId, { ...input("טלפון", 100000), addOns: [] });
    expect((await findProduct(phoneId))!.addOns).toEqual([]);
  });

  it("go away with either Product", async () => {
    const first = await phoneWithCase();
    await deleteProduct(first.caseId);
    expect((await findProduct(first.phoneId))!.addOns).toEqual([]);
    const second = await phoneWithCase();
    await deleteProduct(second.phoneId);
    expect(await getDb().select().from(productAddOns)).toEqual([]);
  });

  it("can't be the Product itself, or have a wrong discount", async () => {
    const { phoneId, caseId } = await phoneWithCase();
    await expectViolation(
      getDb().insert(productAddOns).values({
        productId: phoneId,
        addOnProductId: phoneId,
        discountPercent: 10,
      }),
      "product_add_ons_not_itself",
    );
    await expectViolation(
      getDb()
        .update(productAddOns)
        .set({ discountPercent: 101 })
        .where(eq(productAddOns.addOnProductId, caseId)),
      "product_add_ons_discount_percent_valid",
    );
  });

  it("are offered only with the Variants that can be bought", async () => {
    const { phoneId, caseId } = await phoneWithCase();
    await saveOptions(caseId, [{ name: "צבע", values: [{ value: "שחור" }, { value: "כחול" }] }]);
    const [black, blue] = (await findProduct(caseId))!.variants;
    const soldOut = { price: 5000, compareAtPrice: null, stock: 0 };
    await updateVariants(caseId, new Map([[black!.id, soldOut]]));
    expect(await listAvailableAddOns(phoneId)).toMatchObject([
      {
        name: "כיסוי",
        discountPercent: 20,
        variants: [{ id: blue!.id, name: "כחול", price: 5000, discountedPrice: 4000 }],
      },
    ]);
    await updateVariants(caseId, new Map([[blue!.id, soldOut]]));
    expect(await listAvailableAddOns(phoneId)).toEqual([]);
  });

  it("are discounted in the Cart only while their Product is there and in stock", async () => {
    const { phoneId, caseId } = await phoneWithCase();
    const phone = { variantId: await variantOf(phoneId), quantity: 1 };
    const cases = { variantId: await variantOf(caseId), quantity: 2 };

    expect(await loadCart([cases])).toMatchObject({ total: 10000, lines: [{ discount: 0 }] });
    expect(await loadCart([cases, phone])).toMatchObject({
      total: 109000,
      lines: [{ discount: 1000, discountedQuantity: 1, lineTotal: 9000 }, { discount: 0 }],
    });
    await updateVariants(
      phoneId,
      new Map([[phone.variantId, { price: 100000, compareAtPrice: null, stock: 0 }]]),
    );
    expect((await loadCart([cases, phone])).total).toBe(10000);
  });

  it("keep their discount in the Order after the catalog changes", async () => {
    const { phoneId, caseId } = await phoneWithCase();
    const cart = await loadCart([
      { variantId: await variantOf(phoneId), quantity: 1 },
      { variantId: await variantOf(caseId), quantity: 2 },
    ]);
    // The total before the discount is above this amount, and the one after it isn't.
    const method = await createShippingMethod({
      name: "איסוף",
      price: 3000,
      freeAbove: 109500,
      isSelfPickup: true,
    });
    const id = await savePendingOrder(
      undefined,
      cart,
      {
        customerName: "ישראל ישראלי",
        customerPhone: "0501234567",
        customerEmail: "a@example.com",
        customerTaxId: null,
        deliveryCity: null,
        deliveryStreet: null,
        deliveryDetails: null,
        deliveryPostalCode: null,
        note: null,
      },
      method,
    );
    await updateProduct(phoneId, { ...input("טלפון", 100000), addOns: [] });
    const order = (await findPendingOrder(id))!;
    expect(order).toMatchObject({ linesTotal: 109000, shippingPrice: 3000, total: 112000 });
    expect(order.lines).toMatchObject([
      { discount: 0 },
      { unitPrice: 5000, quantity: 2, discount: 1000 },
    ]);
    expect(order.lines.reduce((sum, line) => sum + orderLineTotal(line), 0)).toBe(109000);
  });
});
