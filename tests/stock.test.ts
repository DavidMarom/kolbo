import { readFileSync } from "node:fs";
import { asc, eq, sql } from "drizzle-orm";
import { beforeEach, describe, expect, it, test } from "vitest";
import { loadCart } from "@/cart/cart";
import type { OptionInput } from "@/catalog/option-input";
import { createProduct, deleteProduct, findProduct, updateProduct } from "@/catalog/products";
import { findShortages, takeStock } from "@/catalog/stock";
import { parseStock, parseStockForm } from "@/catalog/stock-input";
import { saveOptions, updateVariants, variantName } from "@/catalog/variants";
import { getDb } from "@/db";
import { orderLines, orders } from "@/db/schema";
import { resetDb } from "./db";

const product = {
  name: "חולצה",
  description: "",
  slug: undefined,
  categoryIds: [],
  variant: { price: 5000, compareAtPrice: null },
};
const option = (name: string, ...values: string[]): OptionInput => ({
  name,
  values: values.map((value) => ({ value })),
});

async function savedOptions(id: string): Promise<OptionInput[]> {
  return (await findProduct(id))!.options.map(({ id, name, values }) => ({
    id,
    name,
    values: values.map(({ id, value }) => ({ id, value })),
  }));
}

async function stocksOf(id: string) {
  const product = (await findProduct(id))!;
  return Object.fromEntries(
    product.variants.map((variant) => [variantName(product, variant), variant.stock]),
  );
}

async function addShirt(stocks: (number | null)[]) {
  const options = [option("מידה", ...["S", "M", "L"].slice(0, stocks.length))];
  const { id } = (await createProduct({ ...product, stock: { options, stocks } }))!;
  return { id, variants: (await findProduct(id))!.variants };
}

async function addOrder(lines: { variantId: string; quantity: number }[]) {
  const [order] = await getDb()
    .insert(orders)
    .values({
      customerName: "ישראל ישראלי",
      customerPhone: "0501234567",
      customerEmail: "customer@example.com",
      shippingMethodName: "איסוף עצמי",
      isSelfPickup: true,
      linesTotal: 0,
      shippingPrice: 0,
      total: 0,
    })
    .returning();
  await getDb()
    .insert(orderLines)
    .values(
      lines.map((line, position) => ({
        ...line,
        orderId: order!.id,
        productName: "חולצה",
        unitPrice: 0,
        position,
      })),
    );
  return order!.id;
}

const take = (orderId: string) => getDb().transaction((tx) => takeStock(tx, orderId));

test.each([
  ["", null],
  ["  ", null],
  ["0", 0],
  [" 12 ", 12],
  ["-1", undefined],
  ["1.5", undefined],
  ["הרבה", undefined],
  ["1000000", undefined],
])("reads the stock %j as %s", (text, stock) => {
  expect(parseStock(text)).toBe(stock);
});

describe("parseStockForm", () => {
  const colors = JSON.stringify([option("צבע", "אדום", "כחול")]);

  it("tells apart no limit and what the Merchant didn't change", () => {
    expect(parseStockForm(colors, '["", null]').input?.stocks).toEqual([null, undefined]);
  });

  it.each([
    ["wrong number", '["1", "x"]'],
    ["missing combination", '["1"]'],
    ["not JSON", ""],
  ])("refuses: %s", (_, stocks) => {
    expect(parseStockForm(colors, stocks).error).toBeTruthy();
  });
});

describe("the stock of a Product", () => {
  beforeEach(resetDb);

  it("is set for each color and size of a new Product, and 0 is Out of Stock", async () => {
    const { id } = (await createProduct({
      ...product,
      stock: {
        options: [option("צבע", "אדום", "כחול"), option("מידה", "S", "M")],
        stocks: [3, 0, null, 7],
      },
    }))!;
    expect(await stocksOf(id)).toEqual({
      "אדום / S": 3,
      "אדום / M": 0,
      "כחול / S": null,
      "כחול / M": 7,
    });
    const { variants } = (await findProduct(id))!;
    expect(variants.map(({ outOfStock }) => outOfStock)).toEqual([false, true, false, false]);
    expect(variants.every(({ price }) => price === 5000)).toBe(true);
  });

  it("is one number for a Product with no color or size", async () => {
    const { id } = (await createProduct({ ...product, stock: { options: [], stocks: [4] } }))!;
    expect(await stocksOf(id)).toEqual({ "": 4 });
    await updateProduct(id, { ...product, stock: { options: [], stocks: [0] } });
    expect(await stocksOf(id)).toEqual({ "": 0 });
  });

  it("doesn't undo a sale made while a form was open", async () => {
    const { id, variants } = await addShirt([5, 5]);
    const options = await savedOptions(id);
    await take(await addOrder([{ variantId: variants[0]!.id, quantity: 2 }]));
    await updateProduct(id, { ...product, stock: { options, stocks: [undefined, 9] } });
    expect(await stocksOf(id)).toEqual({ S: 3, M: 9 });
    await updateVariants(id, new Map([[variants[0]!.id, { price: 1, compareAtPrice: null }]]));
    expect(await stocksOf(id)).toEqual({ S: 3, M: 9 });
  });

  it("is never made up when options change without it", async () => {
    const { id } = await addShirt([5, 2]);
    const [size] = await savedOptions(id);
    await saveOptions(id, [size!, option("צבע", "אדום", "כחול")]);
    expect(await stocksOf(id)).toEqual({
      "S / אדום": 5,
      "S / כחול": 0,
      "M / אדום": 2,
      "M / כחול": 0,
    });
    await saveOptions(id, []);
    expect(await stocksOf(id)).toEqual({ "": 7 });

    const unlimited = await addShirt([null]);
    await saveOptions(unlimited.id, [option("צבע", "אדום", "כחול")]);
    expect(await stocksOf(unlimited.id)).toEqual({ אדום: null, כחול: null });
  });

  it("limits the Cart", async () => {
    const { variants } = await addShirt([2, null, 0]);
    const cart = await loadCart(variants.map(({ id }) => ({ variantId: id, quantity: 5 })));
    expect(cart.lines).toMatchObject([
      { quantity: 2, maxQuantity: 2, isLowered: true, lineTotal: 10000 },
      { quantity: 5, maxQuantity: 99, isLowered: false },
      { quantity: 5, isLowered: false, outOfStock: true },
    ]);
    expect(cart.total).toBe(35000);
  });
});

describe("takeStock", () => {
  beforeEach(resetDb);

  it("lowers only what was bought, and leaves no limit alone", async () => {
    const { id, variants } = await addShirt([5, null, 4]);
    const [s, m] = variants;
    await take(
      await addOrder([
        { variantId: s!.id, quantity: 5 },
        { variantId: m!.id, quantity: 3 },
      ]),
    );
    expect(await stocksOf(id)).toEqual({ S: 0, M: null, L: 4 });
    expect((await findProduct(id))!.variants[0]!.outOfStock).toBe(true);
  });

  it("stops at 0, and keeps how many are missing", async () => {
    const { id, variants } = await addShirt([2, 2]);
    const orderId = await addOrder(variants.map(({ id }) => ({ variantId: id, quantity: 2 })));
    await updateVariants(
      id,
      new Map([[variants[0]!.id, { price: 1, compareAtPrice: null, stock: 1 }]]),
    );
    expect(await findShortages(orderId)).toMatchObject([{ quantity: 2, stock: 1 }]);
    await take(orderId);
    expect(await stocksOf(id)).toEqual({ S: 0, M: 0 });
    const lines = await getDb()
      .select({ missing: orderLines.missingQuantity })
      .from(orderLines)
      .where(eq(orderLines.orderId, orderId))
      .orderBy(asc(orderLines.position));
    expect(lines).toEqual([{ missing: 1 }, { missing: 0 }]);
  });

  it("counts every one of many Orders at once", async () => {
    const [a, b] = [await addShirt([20]), await addShirt([20])];
    const [first, second] = [a.variants[0]!.id, b.variants[0]!.id];
    const ids = [];
    for (let i = 0; i < 12; i++) {
      const pair = i % 2 ? [first, second] : [second, first];
      ids.push(await addOrder(pair.map((variantId) => ({ variantId, quantity: 2 }))));
    }
    await Promise.all(ids.map(take));
    expect(await stocksOf(a.id)).toEqual({ S: 0 });
    expect(await stocksOf(b.id)).toEqual({ S: 0 });
    expect(await getDb().$count(orderLines, sql`missing_quantity = 2`)).toBe(4);
  });

  it("survives a deleted Product", async () => {
    const { id, variants } = await addShirt([5]);
    const orderId = await addOrder([{ variantId: variants[0]!.id, quantity: 1 }]);
    await deleteProduct(id);
    await take(orderId);
    expect(await findShortages(orderId)).toEqual([]);
  });
});

test("the migration keeps every Product as sellable as it was", async () => {
  const migration = readFileSync("drizzle/0006_stock.sql", "utf8");
  const rollback = new Error("rollback");
  await expect(
    getDb().transaction(async (tx) => {
      // The tables as they were, only in this transaction.
      await tx.execute(sql`create schema before_stock`);
      await tx.execute(sql`set local search_path to before_stock`);
      await tx.execute(sql`create table variants (id integer, out_of_stock boolean not null)`);
      await tx.execute(sql`create table order_lines (quantity integer not null)`);
      await tx.execute(sql`insert into variants values (1, false), (2, true)`);
      await tx.execute(sql.raw(migration));
      const rows = await tx.execute(sql`select id, stock, out_of_stock from variants order by id`);
      expect([...rows]).toEqual([
        { id: 1, stock: null, out_of_stock: false },
        { id: 2, stock: 0, out_of_stock: true },
      ]);
      throw rollback;
    }),
  ).rejects.toBe(rollback);
});
