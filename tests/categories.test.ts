import { beforeEach, describe, expect, it } from "vitest";
import {
  createCategory,
  deleteCategory,
  findCategory,
  findCategoryBySlug,
  listCategories,
  moveCategory,
  updateCategory,
} from "@/catalog/categories";
import { parseCategory } from "@/catalog/category-input";
import { createProduct, findProduct, listProducts, updateProduct } from "@/catalog/products";
import { resetDb } from "./db";

const category = (name: string, productIds: string[] = []) => ({
  name,
  slug: undefined,
  productIds,
});
const product = (name: string, categoryIds: string[] = []) => ({
  name,
  description: "",
  slug: undefined,
  categoryIds,
  variant: { price: 100, compareAtPrice: null, outOfStock: false },
});

it("parseCategory reports a missing name and an unusable slug", () => {
  expect(Object.keys(parseCategory({ name: "", slug: "!", productIds: [] }).errors!)).toEqual([
    "name",
    "slug",
  ]);
});

describe("Categories", () => {
  beforeEach(resetDb);
  const names = async () => (await listCategories()).map(({ name }) => name);

  it("get a slug from the name, with a number if it's taken", async () => {
    await createCategory(category("חולצות קיץ"));
    expect((await createCategory(category("חולצות קיץ")))?.slug).toBe("חולצות-קיץ-2");
    expect(await createCategory({ ...category("אחר"), slug: "חולצות-קיץ" })).toBeUndefined();
    expect((await findCategoryBySlug("חולצות-קיץ"))?.name).toBe("חולצות קיץ");
  });

  it("are listed in the order the Merchant sets", async () => {
    const a = (await createCategory(category("א")))!;
    await createCategory(category("ב"));
    const c = (await createCategory(category("ג")))!;
    await moveCategory(c.id, "up");
    expect(await names()).toEqual(["א", "ג", "ב"]);
    await moveCategory(a.id, "down");
    expect(await names()).toEqual(["ג", "א", "ב"]);
    await moveCategory(c.id, "up");
    await moveCategory("not-an-id", "up");
    expect(await names()).toEqual(["ג", "א", "ב"]);
    await createCategory(category("ד"));
    expect((await names()).at(-1)).toBe("ד");
  });

  it("hold Products, chosen from either side", async () => {
    const shirts = (await createCategory(category("חולצות")))!;
    const sale = (await createCategory(category("מבצעים")))!;
    const shirt = (await createProduct(product("חולצה", [shirts.id, sale.id])))!;
    const mug = (await createProduct(product("ספל")))!;
    const inCategory = async (id: string) => (await listProducts(id)).map(({ name }) => name);
    expect(await inCategory(shirts.id)).toEqual(["חולצה"]);
    expect(await listProducts()).toHaveLength(2);

    await updateCategory(sale.id, category("מבצעים", [mug.id, crypto.randomUUID(), "bad"]));
    expect(await inCategory(sale.id)).toEqual(["ספל"]);
    await updateProduct(shirt.id, product("חולצה", [sale.id, crypto.randomUUID(), "bad"]));
    expect(await inCategory(sale.id)).toEqual(["ספל", "חולצה"]);
    expect(await inCategory(shirts.id)).toEqual([]);
  });

  it("refuse another Category's slug, and report one that doesn't exist", async () => {
    await createCategory(category("א"));
    const b = (await createCategory(category("ב")))!;
    expect(await updateCategory(b.id, { ...category("ב"), slug: "א" })).toBe("slug-taken");
    expect(await updateCategory(b.id, category("ב"))).toBe("updated");
    expect(await updateCategory(crypto.randomUUID(), category("ב"))).toBe("not-found");
    expect(await updateCategory("bad", category("ב"))).toBe("not-found");
  });

  it("are deleted without their Products", async () => {
    const shirts = (await createCategory(category("חולצות")))!;
    const shirt = (await createProduct(product("חולצה", [shirts.id])))!;
    await deleteCategory(shirts.id);
    expect(await findCategory(shirts.id)).toBeUndefined();
    expect((await findProduct(shirt.id))?.productCategories).toEqual([]);
  });
});
