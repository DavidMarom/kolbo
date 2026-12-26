import { beforeEach, describe, expect, it } from "vitest";
import { loadCart } from "@/cart/cart";
import {
  addLine,
  MAX_LINES,
  MAX_QUANTITY,
  parseLines,
  parseQuantity,
  removeLine,
  serializeLines,
  setQuantity,
} from "@/cart/lines";
import { createProduct, deleteProduct, findProduct } from "@/catalog/products";
import { saveOptions, updateVariants } from "@/catalog/variants";
import { resetDb } from "./db";

const line = (quantity: number) => ({ variantId: crypto.randomUUID(), quantity });
const fullCart = () => Array.from({ length: MAX_LINES }, () => line(MAX_QUANTITY));

describe("the Cart cookie", () => {
  it("reads back what was written, and a full Cart fits in it", () => {
    const lines = fullCart();
    const value = serializeLines(lines);
    expect(parseLines(value)).toEqual(lines);
    expect(encodeURIComponent(value)).toBe(value);
    expect(value.length).toBeLessThan(3000);
  });

  it("skips anything that isn't a line", () => {
    const good = line(2);
    const { variantId } = line(1);
    const value = `x_${variantId}_${variantId}.0_${variantId}.-1_not-an-id.3_${serializeLines([good])}`;
    expect(parseLines(value)).toEqual([good]);
    expect(parseLines("")).toEqual([]);
  });

  it("limits what it reads", () => {
    const { variantId } = line(1);
    expect(parseLines(`${variantId}.5000`)).toEqual([{ variantId, quantity: MAX_QUANTITY }]);
    expect(parseLines(serializeLines([...fullCart(), line(1)]))).toHaveLength(MAX_LINES);
  });
});

it.each([
  ["3", 3],
  [" 07 ", 7],
  ["100", MAX_QUANTITY],
  ["0", undefined],
  ["-1", undefined],
  ["1.5", undefined],
  ["", undefined],
])("reads the quantity %j as %s", (input, quantity) => {
  expect(parseQuantity(input)).toBe(quantity);
});

describe("changing the Cart", () => {
  it("adds up the quantity of a Variant that is already there", () => {
    const [a, b] = [line(1), line(2)];
    expect(addLine([a], b)).toEqual([a, b]);
    expect(addLine([a, b], { ...a, quantity: 3 })).toEqual([{ ...a, quantity: 4 }, b]);
    expect(addLine([a], { ...a, quantity: MAX_QUANTITY })![0]!.quantity).toBe(MAX_QUANTITY);
  });

  it("refuses another Variant when full, but not more of the same", () => {
    const lines = [line(1), ...fullCart().slice(1)];
    expect(addLine(lines, line(1))).toBeUndefined();
    expect(addLine(lines, lines[0]!)![0]!.quantity).toBe(2);
  });

  it("changes and removes only the given Variant", () => {
    const [a, b] = [line(1), line(2)];
    expect(setQuantity([a, b], a.variantId, 5)).toEqual([{ ...a, quantity: 5 }, b]);
    expect(removeLine([a, b], a.variantId)).toEqual([b]);
    expect(setQuantity([b], a.variantId, 5)).toEqual([b]);
  });
});

describe("loadCart", () => {
  beforeEach(resetDb);

  async function shirt() {
    const { id } = (await createProduct(
      {
        name: "חולצה",
        description: "",
        slug: undefined,
        categoryIds: [],
        variant: { price: 4990, compareAtPrice: null, outOfStock: false },
      },
      { contentType: "image/png", data: Buffer.from("png") },
    ))!;
    await saveOptions(id, [
      { name: "מידה", values: [{ value: "S" }, { value: "M" }] },
      { name: "צבע", values: [{ value: "אדום" }] },
    ]);
    const [small, medium] = (await findProduct(id))!.variants;
    return { id, small: small!, medium: medium! };
  }

  it("shows each Variant with its current price, in the order it was added", async () => {
    const { id, small, medium } = await shirt();
    await updateVariants(
      id,
      new Map([[medium.id, { price: 10000, compareAtPrice: null, outOfStock: false }]]),
    );
    const cart = await loadCart([
      { variantId: medium.id, quantity: 1 },
      { variantId: small.id, quantity: 3 },
    ]);
    expect(cart).toMatchObject({ total: 24970, itemCount: 4, hasDeleted: false });
    expect(cart.lines).toMatchObject([
      { productName: "חולצה", variantName: "M / אדום", price: 10000, lineTotal: 10000 },
      { variantName: "S / אדום", lineTotal: 14970, imageId: small.imageId },
    ]);
  });

  it("keeps an Out of Stock Variant out of the total", async () => {
    const { id, small, medium } = await shirt();
    await updateVariants(
      id,
      new Map([[small.id, { price: 4990, compareAtPrice: null, outOfStock: true }]]),
    );
    const cart = await loadCart([
      { variantId: small.id, quantity: 2 },
      { variantId: medium.id, quantity: 1 },
    ]);
    expect(cart.total).toBe(4990);
    expect(cart.lines[0]!.outOfStock).toBe(true);
  });

  it("leaves out a deleted Variant and says so", async () => {
    const { id, small } = await shirt();
    await deleteProduct(id);
    expect(await loadCart([{ variantId: small.id, quantity: 2 }])).toEqual({
      lines: [],
      total: 0,
      itemCount: 0,
      hasDeleted: true,
    });
    expect((await loadCart([])).hasDeleted).toBe(false);
  });
});
