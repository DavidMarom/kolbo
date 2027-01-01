import { beforeEach, describe, expect, it, test } from "vitest";
import { detectImageType, MAX_IMAGE_BYTES, parseImage } from "@/catalog/image-input";
import { findImage } from "@/catalog/images";
import { formatPrice, parsePrice, priceToInput } from "@/catalog/price";
import { parseProduct, type ProductFormValues } from "@/catalog/product-input";
import {
  createProduct,
  deleteProduct,
  findProduct,
  findProductBySlug,
  updateProduct,
} from "@/catalog/products";
import { slugify } from "@/catalog/slug";
import { getDb } from "@/db";
import { images } from "@/db/schema";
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

test("a price in a form field reads back as the same amount", () => {
  for (const agorot of [0, 5, 4990, 129905, 999999999]) {
    expect(parsePrice(priceToInput(agorot))).toBe(agorot);
  }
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
    slug: "",
    categoryIds: [],
    variant: { price: "50", compareAtPrice: "" },
    mainImageId: "",
    stock: null,
    addOns: null,
  };
  const variant = values.variant!;

  it("accepts a name and a price alone", () => {
    expect(parseProduct(values).input).toMatchObject({
      variant: { price: 5000, compareAtPrice: null },
      slug: undefined,
    });
  });

  it.each([
    ["name", { name: "" }],
    ["price", { variant: { ...variant, price: "" } }],
    ["compareAtPrice", { variant: { ...variant, compareAtPrice: "50" } }],
    ["compareAtPrice", { variant: { ...variant, compareAtPrice: "abc" } }],
    ["options", { stock: { options: "[]", stocks: '["-1"]' } }],
    ["slug", { slug: "!!!" }],
  ])("reports an error on %s for %j", (field, change) => {
    expect(Object.keys(parseProduct({ ...values, ...change }).errors ?? {})).toEqual([field]);
  });
});

const PNG = Buffer.from("\x89PNG\r\n\x1a\n rest", "latin1");
const png = { contentType: "image/png", data: PNG };

describe("parseImage", () => {
  const parse = (fields: Record<string, string | File>) => {
    const formData = new FormData();
    for (const [name, value] of Object.entries(fields)) formData.set(name, value);
    return parseImage(formData);
  };

  it("keeps, removes or replaces the image", async () => {
    expect(await parse({ image: new File([], "") })).toEqual({ image: undefined });
    expect(await parse({ removeImage: "on" })).toEqual({ image: null });
    expect(await parse({ image: new File([PNG], "a.txt") })).toEqual({ image: png });
  });

  it("refuses a file that isn't an image, whatever it says it is, and one that is too large", async () => {
    const svg = new File(["<svg/>"], "a.png", { type: "image/png" });
    expect((await parse({ image: svg })).error).toContain("JPG");
    const large = new File([PNG, new Uint8Array(MAX_IMAGE_BYTES)], "a.png");
    expect((await parse({ image: large })).error).toContain("גדולה");
  });

  it("knows JPEG and WebP", () => {
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("image/jpeg");
    expect(detectImageType(Buffer.from("RIFF1234WEBPVP8 "))).toBe("image/webp");
    expect(detectImageType(Buffer.from("RIFF1234WAVE"))).toBeUndefined();
  });
});

const input = {
  name: "כובע",
  description: "",
  slug: undefined,
  categoryIds: [],
  variant: { price: 5000, compareAtPrice: 7000, stock: 0 },
};

describe("createProduct", () => {
  beforeEach(resetDb);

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

describe("updateProduct", () => {
  beforeEach(resetDb);

  const changed = {
    name: "כובע קש",
    description: "לקיץ",
    slug: "כובע",
    categoryIds: [],
    variant: { price: 6000, compareAtPrice: null, stock: 8 },
  };

  it("changes the Product and its default Variant", async () => {
    const { id } = (await createProduct(input))!;
    expect(await updateProduct(id, changed)).toBe("updated");
    expect(await findProduct(id)).toMatchObject({
      name: "כובע קש",
      description: "לקיץ",
      slug: "כובע",
      variants: [{ price: 6000, compareAtPrice: null, stock: 8, outOfStock: false }],
    });
  });

  it("refuses another Product's slug, and changes nothing", async () => {
    await createProduct(input);
    const { id } = (await createProduct(input))!;
    expect(await updateProduct(id, changed)).toBe("slug-taken");
    expect(await findProduct(id)).toMatchObject({ name: "כובע", slug: "כובע-2" });
  });

  it("makes an empty slug from the name, with a number if it's taken", async () => {
    await createProduct({ ...input, name: "צעיף" });
    const { id } = (await createProduct(input))!;
    await updateProduct(id, { ...changed, name: "צעיף", slug: undefined });
    expect((await findProduct(id))?.slug).toBe("צעיף-2");
  });

  it("keeps, replaces and removes the image, and leaves no unused one", async () => {
    const { id } = (await createProduct(input, png))!;
    const imageId = async () => (await findProduct(id))!.variants[0]!.imageId;
    const first = await imageId();
    expect((await findImage(first!))?.data).toEqual(PNG);

    await updateProduct(id, changed);
    expect(await imageId()).toBe(first);

    await updateProduct(id, changed, png);
    expect(await imageId()).not.toBe(first);
    expect(await findImage(first!)).toBeUndefined();

    await updateProduct(id, changed, null);
    expect(await imageId()).toBeNull();
    expect(await getDb().$count(images)).toBe(0);
  });

  it("reports a Product that doesn't exist", async () => {
    expect(await updateProduct(crypto.randomUUID(), changed)).toBe("not-found");
    expect(await updateProduct("not-an-id", changed)).toBe("not-found");
  });
});

describe("deleteProduct", () => {
  beforeEach(resetDb);

  it("deletes the Product and its image, and no other", async () => {
    const { id } = (await createProduct(input, png))!;
    const other = (await createProduct(input, png))!;
    await deleteProduct(id);
    expect(await findProduct(id)).toBeUndefined();
    expect((await findProduct(other.id))?.variants).toHaveLength(1);
    expect(await getDb().$count(images)).toBe(1);
  });
});
