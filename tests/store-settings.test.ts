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
    expect(parseSettings({ name: "" }).input).toEqual({ name: null });
    expect(parseSettings({ name: "הבית של דנה" }).input).toEqual({ name: "הבית של דנה" });
    expect(parseSettings({ name: "א".repeat(61) }).errors?.name).toContain("60");
  });
});

describe("the settings of the Store", () => {
  beforeEach(resetDb);

  it("are empty before the first save", async () => {
    expect(await findStoreSettings()).toEqual({ name: null, logoImageId: null });
  });

  it("keep, replace and remove the logo, and leave no unused image", async () => {
    await updateStoreSettings({ name: "הבית" }, logo);
    const first = await findStoreSettings();
    expect(first).toEqual({ name: "הבית", logoImageId: expect.any(String) });

    await updateStoreSettings({ name: "הגינה" });
    expect(await findStoreSettings()).toEqual({ name: "הגינה", logoImageId: first.logoImageId });

    await updateStoreSettings({ name: "הגינה" }, logo);
    expect((await findStoreSettings()).logoImageId).not.toBe(first.logoImageId);
    expect(await getDb().$count(images)).toBe(1);

    await updateStoreSettings({ name: null }, null);
    expect(await findStoreSettings()).toEqual({ name: null, logoImageId: null });
    expect(await getDb().$count(images)).toBe(0);
  });

  it("survive two saves at once", async () => {
    await Promise.all([
      updateStoreSettings({ name: "א" }, logo),
      updateStoreSettings({ name: "ב" }, logo),
    ]);
    expect(await getDb().$count(images)).toBe(1);
  });

  it("keep the logo when a Product and its image are deleted", async () => {
    await updateStoreSettings({ name: null }, logo);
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

  it("have one row at most", async () => {
    await expectViolation(getDb().insert(storeSettings).values({ id: 2 }), "store_settings_one_row");
  });
});
