import { beforeEach, describe, expect, it, test } from "vitest";
import { formatPrice, parsePrice } from "@/catalog/price";
import { parseProduct, type ProductFormValues } from "@/catalog/product-input";
import { createProduct, findProductBySlug } from "@/catalog/products";
import { slugify } from "@/catalog/slug";
import { resetDb } from "./db";

test.each([
  ["49.90", 4990],
  ["49.9", 4990],
  ["49", 4900],
  ["0", 0],
  ["1,299", 129900],
  ["1,299.05", 129905],
  ["49,90", undefined],
  ["1.999", undefined],
  ["-5", undefined],
  ["₪5", undefined],
  ["", undefined],
])("parsePrice(%j) is %j", (input, agorot) => {
  expect(parsePrice(input)).toBe(agorot);
});

test("prices are shown in shekels", () => {
  expect(formatPrice(129905)).toContain("1,299.05");
  expect(formatPrice(129905)).toContain("₪");
});

test.each([
  ["חולצה כחולה", "חולצה-כחולה"],
  ["  ז'קט 100% צמר! ", "זקט-100-צמר"],
  ["שָׁלוֹם", "שלום"],
  ["תל־אביב / T-Shirt", "תל-אביב-t-shirt"],
  ["🎁", ""],
])("slugify(%j) is %j", (name, slug) => {
  expect(slugify(name)).toBe(slug);
});

describe("parseProduct", () => {
  const values: ProductFormValues = {
    name: "כובע",
    description: "",
    price: "50",
    compareAtPrice: "",
    slug: "",
    outOfStock: false,
  };

  it("accepts a name and a price alone", () => {
    expect(parseProduct(values).input).toMatchObject({
      price: 5000,
      compareAtPrice: null,
      slug: undefined,
    });
  });

  it.each([
    ["name", { name: "" }],
    ["price", { price: "" }],
    ["compareAtPrice", { compareAtPrice: "50" }],
    ["compareAtPrice", { compareAtPrice: "abc" }],
    ["slug", { slug: "!!!" }],
  ])("reports an error on %s for %j", (field, change) => {
    expect(Object.keys(parseProduct({ ...values, ...change }).errors ?? {})).toEqual([field]);
  });
});

describe("createProduct", () => {
  beforeEach(resetDb);

  const input = {
    name: "כובע",
    description: "",
    slug: undefined,
    price: 5000,
    compareAtPrice: 7000,
    outOfStock: true,
  };

  it("adds the Product with one default Variant", async () => {
    await createProduct(input);
    expect(await findProductBySlug("כובע")).toMatchObject({
      name: "כובע",
      variants: [{ price: 5000, compareAtPrice: 7000, outOfStock: true, combinationKey: "" }],
    });
  });

  it("numbers a repeated slug made from the name, but refuses one the Merchant chose", async () => {
    expect((await createProduct(input))?.slug).toBe("כובע");
    expect((await createProduct(input))?.slug).toBe("כובע-2");
    expect(await createProduct({ ...input, slug: "כובע" })).toBeUndefined();
  });
});
