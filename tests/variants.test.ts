import { beforeEach, describe, expect, it, test } from "vitest";
import { parseOptions, type OptionInput } from "@/catalog/option-input";
import { createProduct, deleteProduct, findProduct, updateProduct } from "@/catalog/products";
import { summarizeVariants } from "@/catalog/summary";
import { readVariantsForm, writeVariantsForm } from "@/catalog/variant-input";
import {
  productImages,
  saveOptions,
  setVariantImage,
  updateVariants,
  variantName,
} from "@/catalog/variants";
import { getDb } from "@/db";
import { images, variantOptionValues } from "@/db/schema";
import { resetDb } from "./db";

const png = { contentType: "image/png", data: Buffer.from("png") };
const input = {
  name: "חולצה",
  description: "",
  slug: undefined,
  categoryIds: [],
  variant: { price: 5000, compareAtPrice: 7000 },
};
const option = (name: string, ...values: string[]): OptionInput => ({
  name,
  values: values.map((value) => ({ value })),
});

/** The saved options, in the way the options form sends them back. */
async function savedOptions(id: string): Promise<OptionInput[]> {
  return (await findProduct(id))!.options.map(({ id, name, values }) => ({
    id,
    name,
    values: values.map(({ id, value }) => ({ id, value })),
  }));
}

/** The Variants by name, in order. */
async function variantsOf(id: string) {
  const product = (await findProduct(id))!;
  return new Map(product.variants.map((variant) => [variantName(product, variant), variant]));
}

describe("parseOptions", () => {
  const parse = (options: unknown) => parseOptions(JSON.stringify(options));

  it("trims names, and drops what was left empty", () => {
    const result = parse([
      { name: " מידה ", values: [{ value: " S " }, { value: " " }] },
      { name: "", values: [] },
    ]);
    expect(result.options).toEqual([{ name: "מידה", values: [{ value: "S" }] }]);
    expect(parse([]).options).toEqual([]);
  });

  it.each([
    ["שם לכל אפשרות", [option("", "S")]],
    ["לפחות ערך אחד", [option("מידה")]],
    ["פעמיים", [option("מידה", "S", "S")]],
    ["פעמיים", [option("מידה", "S"), option("מידה", "M")]],
    ["עד 50 תווים", [option("מידה", "S".repeat(51))]],
    ["עד 100", ["א", "ב", "ג"].map((name) => option(name, "1", "2", "3", "4", "5"))],
  ])("explains: %s", (message, options) => {
    expect(parse(options).error).toContain(message);
  });

  it("survives anything that isn't options", () => {
    for (const json of ["", "null", "3", '[null, 1, {"values": 5}]']) {
      expect(parseOptions(json)).toEqual({ options: [] });
    }
  });
});

test("the Variants form reads back what was written", () => {
  const values = { price: "50", compareAtPrice: "", stock: "3" };
  const other = { price: "", compareAtPrice: "9" };
  const formData = writeVariantsForm([
    { id: "a", ...values },
    { id: "b", ...other },
  ]);
  expect(readVariantsForm(formData)).toEqual(
    new Map([
      ["a", values],
      ["b", other],
    ]),
  );
});

test("a list shows the cheapest Variant that can be bought", () => {
  const variant = { price: 100, compareAtPrice: null, outOfStock: false, imageId: null };
  const cheap = { ...variant, price: 50, outOfStock: true };
  const dear = { ...variant, price: 200, imageId: "image" };
  expect(summarizeVariants([cheap, dear, variant])).toEqual({
    variant,
    from: true,
    imageId: "image",
  });
  expect(summarizeVariants([cheap, dear, variant], "main").imageId).toBe("main");
  expect(summarizeVariants([cheap, variant])).toMatchObject({ variant, from: false });
  expect(summarizeVariants([cheap])).toMatchObject({ variant: cheap, from: false });
});

describe("saveOptions", () => {
  beforeEach(resetDb);

  it("turns the default Variant into one per combination, with its price and image", async () => {
    const { id } = (await createProduct(input, png))!;
    const [original] = (await findProduct(id))!.variants;
    await saveOptions(id, [option("מידה", "S", "M"), option("צבע", "אדום", "כחול")]);

    const variants = await variantsOf(id);
    expect([...variants.keys()]).toEqual(["S / אדום", "S / כחול", "M / אדום", "M / כחול"]);
    expect(variants.get("S / אדום")!.id).toBe(original!.id);
    for (const variant of variants.values()) {
      expect(variant).toMatchObject({
        price: 5000,
        compareAtPrice: 7000,
        imageId: original!.imageId,
      });
    }
  });

  it("keeps Variants when values are renamed, swapped and reordered", async () => {
    const { id } = (await createProduct(input))!;
    await saveOptions(id, [option("מידה", "S", "M"), option("צבע", "אדום")]);
    const before = await variantsOf(id);
    const [size, color] = await savedOptions(id);
    const [s, m] = size!.values;
    await saveOptions(id, [
      { ...color!, name: "מידה" },
      {
        ...size!,
        name: "צבע",
        values: [
          { ...m!, value: "S" },
          { ...s!, value: "M" },
        ],
      },
    ]);
    const after = await variantsOf(id);
    expect([...after.keys()]).toEqual(["אדום / S", "אדום / M"]);
    expect(after.get("אדום / S")!.id).toBe(before.get("M / אדום")!.id);
    expect(after.get("אדום / M")!.id).toBe(before.get("S / אדום")!.id);
  });

  it("gives a new value the price of a similar Variant, and only an image that fits", async () => {
    const { id } = (await createProduct(input))!;
    await saveOptions(id, [option("מידה", "S"), option("צבע", "אדום", "כחול")]);
    const before = await variantsOf(id);
    const red = before.get("S / אדום")!;
    const blue = before.get("S / כחול")!;
    await setVariantImage(id, red.id, png);
    await setVariantImage(id, blue.id, png);
    await updateVariants(id, new Map([[blue.id, { price: 9000, compareAtPrice: null, stock: 0 }]]));

    const [size, color] = await savedOptions(id);
    size!.values.push({ value: "M" });
    color!.values.push({ value: "ירוק" });
    await saveOptions(id, [size!, color!]);

    const after = await variantsOf(id);
    expect(after.size).toBe(6);
    expect(after.get("S / כחול")).toMatchObject({ id: blue.id, price: 9000, outOfStock: true });
    expect(after.get("M / כחול")).toMatchObject({
      price: 9000,
      // Next to Variants that have a stock, a new one starts with none.
      stock: 0,
      imageId: after.get("S / כחול")!.imageId,
    });
    expect(after.get("S / ירוק")!.imageId).toBeNull();
  });

  it("deletes the Variants of a removed value, and the images that only they used", async () => {
    const { id } = (await createProduct(input))!;
    await saveOptions(id, [option("צבע", "אדום", "כחול")]);
    const before = await variantsOf(id);
    for (const variant of before.values()) await setVariantImage(id, variant.id, png);
    const [color] = await savedOptions(id);
    await saveOptions(id, [{ ...color!, values: color!.values.slice(1) }]);

    const after = await variantsOf(id);
    expect([...after.keys()]).toEqual(["כחול"]);
    expect(after.get("כחול")!.id).toBe(before.get("כחול")!.id);
    expect(await getDb().$count(images)).toBe(1);
  });

  it("goes back to one default Variant when all options are removed", async () => {
    const { id } = (await createProduct(input, png))!;
    const [original] = (await findProduct(id))!.variants;
    await saveOptions(id, [option("מידה", "S", "M")]);
    await saveOptions(id, []);
    const product = (await findProduct(id))!;
    expect(product.options).toEqual([]);
    expect(product.variants).toMatchObject([
      { id: original!.id, combinationKey: "", imageId: original!.imageId },
    ]);
    expect(await getDb().$count(variantOptionValues)).toBe(0);
  });

  it("can replace one option with another", async () => {
    const { id } = (await createProduct(input))!;
    await saveOptions(id, [option("מידה", "S", "M")]);
    await saveOptions(id, [option("צבע", "אדום", "כחול", "ירוק")]);
    expect([...(await variantsOf(id)).keys()]).toEqual(["אדום", "כחול", "ירוק"]);
  });

  it("reports a Product that doesn't exist", async () => {
    expect(await saveOptions(crypto.randomUUID(), [])).toBe(false);
    expect(await saveOptions("not-an-id", [])).toBe(false);
  });
});

describe("a Product with options", () => {
  beforeEach(resetDb);

  async function shirt() {
    const { id } = (await createProduct(input, png))!;
    await saveOptions(id, [option("מידה", "S", "M"), option("צבע", "אדום", "כחול")]);
    return id;
  }

  it("keeps the Main Image that the Merchant chose, also when it is replaced", async () => {
    const id = await shirt();
    const variants = await variantsOf(id);
    const blue = (await findProduct(id))!.options[1]!.values[1]!.id;
    const { id: blueId, imageId: first } = variants.get("S / כחול")!;
    await setVariantImage(id, blueId, png, blue);
    const blueImage = (await variantsOf(id)).get("S / כחול")!.imageId!;
    expect(productImages((await findProduct(id))!)).toEqual([
      { id: first, name: "אדום" },
      { id: blueImage, name: "כחול" },
    ]);

    const mainImage = async () => (await findProduct(id))!.mainImageId;
    const choose = (mainImageId: string) =>
      updateProduct(id, { ...input, variant: null, mainImageId });
    await choose(first!); // The default already.
    expect(await mainImage()).toBeNull();
    await choose(crypto.randomUUID());
    expect(await mainImage()).toBeNull();
    await choose(blueImage);
    expect(await mainImage()).toBe(blueImage);

    // Another blue Variant still has it.
    await setVariantImage(id, blueId, png);
    expect(await mainImage()).toBe(blueImage);
    await setVariantImage(id, blueId, png, blue);
    const replaced = (await variantsOf(id)).get("M / כחול")!.imageId;
    expect(replaced).not.toBe(blueImage);
    expect(await mainImage()).toBe(replaced);

    const [size, color] = await savedOptions(id);
    await saveOptions(id, [size!, { ...color!, values: color!.values.slice(0, 1) }]);
    expect(await mainImage()).toBeNull();
    await deleteProduct(id);
    expect(await getDb().$count(images)).toBe(0);
  });

  it("shares an image between the Variants of one color, or all of them", async () => {
    const id = await shirt();
    const variants = await variantsOf(id);
    const red = (await savedOptions(id))[1]!.values[0]!.id;
    await setVariantImage(id, variants.get("S / אדום")!.id, png, red);
    let after = await variantsOf(id);
    const redImage = after.get("S / אדום")!.imageId;
    expect(redImage).not.toBe(variants.get("S / אדום")!.imageId);
    expect(after.get("M / אדום")!.imageId).toBe(redImage);
    expect(after.get("S / כחול")!.imageId).toBe(variants.get("S / כחול")!.imageId);
    expect(await getDb().$count(images)).toBe(2);

    // Without a new image, the current one is shared.
    await setVariantImage(id, variants.get("M / אדום")!.id, undefined, "all");
    after = await variantsOf(id);
    expect(new Set([...after.values()].map(({ imageId }) => imageId))).toEqual(new Set([redImage]));
    expect(await getDb().$count(images)).toBe(1);
  });

  it("keeps a shared image when one Variant drops it", async () => {
    const id = await shirt();
    const variants = await variantsOf(id);
    await setVariantImage(id, variants.get("S / אדום")!.id, null);
    expect((await variantsOf(id)).get("S / אדום")!.imageId).toBeNull();
    expect(await getDb().$count(images)).toBe(1);
  });

  it("isn't changed by another Product's Variant ids", async () => {
    const id = await shirt();
    const other = (await createProduct(input))!;
    const [variant] = (await findProduct(other.id))!.variants;
    expect(await setVariantImage(id, variant!.id, png)).toBe(false);
    await updateVariants(id, new Map([[variant!.id, { price: 1, compareAtPrice: null }]]));
    expect((await findProduct(other.id))!.variants[0]!.price).toBe(5000);
  });

  it("keeps its Variants when an old Product form is saved", async () => {
    const id = await shirt();
    const before = await variantsOf(id);
    const variant = { price: 1, compareAtPrice: null, stock: 0 };
    await updateProduct(id, { ...input, name: "חולצה חדשה", variant }, png);
    expect((await findProduct(id))!.name).toBe("חולצה חדשה");
    expect((await variantsOf(id)).get("S / אדום")).toEqual(before.get("S / אדום"));
    expect(await getDb().$count(images)).toBe(1);
  });

  it("is deleted with its options, Variants and images", async () => {
    const id = await shirt();
    await deleteProduct(id);
    expect(await findProduct(id)).toBeUndefined();
    expect(await getDb().$count(images)).toBe(0);
    expect(await getDb().$count(variantOptionValues)).toBe(0);
  });
});
