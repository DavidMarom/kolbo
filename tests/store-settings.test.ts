import { beforeEach, describe, expect, it } from "vitest";
import { createProduct, deleteProduct } from "@/catalog/products";
import { getDb } from "@/db";
import { images, storeSettings } from "@/db/schema";
import { findStoreSettings, updateStoreSettings } from "@/store/settings";
import { parseSettings } from "@/store/settings-input";
import { expectViolation, resetDb } from "./db";

const logo = { contentType: "image/png", data: Buffer.from("logo") };

describe("parseSettings", () => {
  it("takes an empty name as no name, and refuses a very long one", () => {
    expect(parseSettings({ name: "", theme: "quiet" }).input).toEqual({ name: null, theme: "quiet" });
    expect(parseSettings({ name: "הבית של דנה", theme: "catalog" }).input).toEqual({
      name: "הבית של דנה",
      theme: "catalog",
    });
    expect(parseSettings({ name: "א".repeat(61), theme: "quiet" }).errors?.name).toContain("60");
  });

  it("refuses a Theme that doesn't exist", () => {
    expect(parseSettings({ name: "", theme: "" }).errors).toHaveProperty("theme");
    expect(parseSettings({ name: "א".repeat(61), theme: "neon" }).errors).toEqual({
      name: expect.any(String),
      theme: expect.any(String),
    });
  });
});

describe("the settings of the Store", () => {
  beforeEach(resetDb);

  it("are empty before the first save", async () => {
    expect(await findStoreSettings()).toEqual({ name: null, logoImageId: null, theme: "quiet" });
  });

  it("keep, replace and remove the logo, and leave no unused image", async () => {
    await updateStoreSettings({ name: "הבית", theme: "quiet" }, logo);
    const first = await findStoreSettings();
    expect(first).toEqual({ name: "הבית", logoImageId: expect.any(String), theme: "quiet" });

    await updateStoreSettings({ name: "הגינה", theme: "quiet" });
    expect(await findStoreSettings()).toEqual({
      name: "הגינה",
      logoImageId: first.logoImageId,
      theme: "quiet",
    });

    await updateStoreSettings({ name: "הגינה", theme: "quiet" }, logo);
    expect((await findStoreSettings()).logoImageId).not.toBe(first.logoImageId);
    expect(await getDb().$count(images)).toBe(1);

    await updateStoreSettings({ name: null, theme: "quiet" }, null);
    expect(await findStoreSettings()).toEqual({ name: null, logoImageId: null, theme: "quiet" });
    expect(await getDb().$count(images)).toBe(0);
  });

  it("survive two saves at once", async () => {
    await Promise.all([
      updateStoreSettings({ name: "א", theme: "quiet" }, logo),
      updateStoreSettings({ name: "ב", theme: "quiet" }, logo),
    ]);
    expect(await getDb().$count(images)).toBe(1);
  });

  it("keep the logo when a Product and its image are deleted", async () => {
    await updateStoreSettings({ name: null, theme: "quiet" }, logo);
    const product = await createProduct(
      {
        name: "ספל",
        description: "",
        slug: undefined,
        categoryIds: [],
        variant: { price: 100, compareAtPrice: null, outOfStock: false },
      },
      logo,
    );
    await deleteProduct(product!.id);
    expect((await findStoreSettings()).logoImageId).not.toBeNull();
    expect(await getDb().$count(images)).toBe(1);
  });

  it("keep the Theme, and accept only one that exists", async () => {
    await updateStoreSettings({ name: null, theme: "colorful" });
    expect((await findStoreSettings()).theme).toBe("colorful");
    await expectViolation(
      getDb().update(storeSettings).set({ theme: "neon" as "quiet" }),
      "store_settings_theme_valid",
    );
  });

  it("have one row at most", async () => {
    await expectViolation(getDb().insert(storeSettings).values({ id: 2 }), "store_settings_one_row");
  });
});
