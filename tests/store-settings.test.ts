import { beforeEach, describe, expect, it } from "vitest";
import { createProduct, deleteProduct } from "@/catalog/products";
import { getDb } from "@/db";
import { images, storeSettings } from "@/db/schema";
import { findStoreSettings, updateStoreSettings } from "@/store/settings";
import { parseSettings, readSettingsForm } from "@/store/settings-input";
import { expectViolation, resetDb } from "./db";

const empty = {
  name: null,
  theme: "quiet",
  featuredProductId: null,
  supportPhone: null,
  supportEmail: null,
  terms: null,
} as const;
const emptyForm = {
  name: "",
  theme: "quiet",
  featuredProductId: "",
  supportPhone: "",
  supportEmail: "",
  terms: "",
};
const logo = { contentType: "image/png", data: Buffer.from("logo") };

describe("parseSettings", () => {
  it("takes an empty name as no name, and refuses a very long one", () => {
    expect(parseSettings(emptyForm).input).toEqual(empty);
    expect(parseSettings({ ...emptyForm, name: "הבית של דנה", theme: "catalog" }).input).toEqual({
      ...empty,
      name: "הבית של דנה",
      theme: "catalog",
    });
    expect(parseSettings({ ...emptyForm, name: "א".repeat(61) }).errors?.name).toContain("60");
  });

  it("refuses a Theme that doesn't exist", () => {
    expect(parseSettings({ ...emptyForm, theme: "" }).errors).toHaveProperty("theme");
    expect(parseSettings({ ...emptyForm, name: "א".repeat(61), theme: "neon" }).errors).toEqual({
      name: expect.any(String),
      theme: expect.any(String),
    });
  });

  it("takes the phone numbers a business can have, and refuses what isn't one", () => {
    for (const supportPhone of ["03-1234567", "+972 50 123 4567", "*1234", "1-800-123-456"]) {
      expect(parseSettings({ ...emptyForm, supportPhone }).input).toEqual({ ...empty, supportPhone });
    }
    for (const supportPhone of ["דנה", "12", "1234*", "050-1234567 דנה", "1".repeat(16)]) {
      expect(parseSettings({ ...emptyForm, supportPhone }).errors).toHaveProperty("supportPhone");
    }
  });

  it("refuses a wrong email address and very long terms", () => {
    const values = { ...emptyForm, supportEmail: "help@", terms: "א".repeat(50_001) };
    expect(parseSettings(values).errors).toEqual({
      supportEmail: expect.any(String),
      terms: expect.stringContaining("50,000"),
    });
  });

  it("reads the line breaks of the terms as the browser sends them", () => {
    const formData = new FormData();
    formData.set("terms", " כללי\r\n\r\nמשלוחים ");
    expect(readSettingsForm(formData).terms).toBe("כללי\n\nמשלוחים");
  });
});

describe("the settings of the Store", () => {
  beforeEach(resetDb);

  it("are empty before the first save", async () => {
    expect(await findStoreSettings()).toEqual({ ...empty, logoImageId: null });
  });

  it("keep, replace and remove the logo, and leave no unused image", async () => {
    await updateStoreSettings({ ...empty, name: "הבית" }, logo);
    const first = await findStoreSettings();
    expect(first).toEqual({ ...empty, name: "הבית", logoImageId: expect.any(String) });

    await updateStoreSettings({ ...empty, name: "הגינה" });
    expect(await findStoreSettings()).toEqual({
      ...empty,
      name: "הגינה",
      logoImageId: first.logoImageId,
    });

    await updateStoreSettings({ ...empty, name: "הגינה" }, logo);
    expect((await findStoreSettings()).logoImageId).not.toBe(first.logoImageId);
    expect(await getDb().$count(images)).toBe(1);

    await updateStoreSettings(empty, null);
    expect(await findStoreSettings()).toEqual({ ...empty, logoImageId: null });
    expect(await getDb().$count(images)).toBe(0);
  });

  it("survive two saves at once", async () => {
    await Promise.all([
      updateStoreSettings({ ...empty, name: "א" }, logo),
      updateStoreSettings({ ...empty, name: "ב" }, logo),
    ]);
    expect(await getDb().$count(images)).toBe(1);
  });

  it("keep the logo when a Product and its image are deleted", async () => {
    await updateStoreSettings(empty, logo);
    const product = await createProduct(
      {
        name: "ספל",
        description: "",
        slug: undefined,
        categoryIds: [],
        variant: { price: 100, compareAtPrice: null },
      },
      logo,
    );
    await deleteProduct(product!.id);
    expect((await findStoreSettings()).logoImageId).not.toBeNull();
    expect(await getDb().$count(images)).toBe(1);
  });

  it("keep the Theme, and accept only one that exists", async () => {
    await updateStoreSettings({ ...empty, theme: "colorful" });
    expect((await findStoreSettings()).theme).toBe("colorful");
    await expectViolation(
      getDb().update(storeSettings).set({ theme: "neon" as "quiet" }),
      "store_settings_theme_valid",
    );
  });

  it("keep the terms and the customer service details", async () => {
    const input = {
      ...empty,
      supportPhone: "*1234",
      supportEmail: "help@example.com",
      terms: "כללי\n\nמשלוחים",
    };
    await updateStoreSettings(input);
    expect(await findStoreSettings()).toEqual({ ...input, logoImageId: null });
    await updateStoreSettings(empty);
    expect(await findStoreSettings()).toEqual({ ...empty, logoImageId: null });
  });

  it("keep the Featured Product until it is deleted", async () => {
    const product = await createProduct({
      name: "ספל",
      description: "",
      slug: undefined,
      categoryIds: [],
      variant: { price: 100, compareAtPrice: null },
    });
    const featuredProductId = product!.id;
    expect(parseSettings({ ...emptyForm, featuredProductId }).input).toEqual({
      ...empty,
      featuredProductId,
    });
    await updateStoreSettings({ ...empty, featuredProductId });
    expect((await findStoreSettings()).featuredProductId).toBe(featuredProductId);
    await deleteProduct(featuredProductId);
    expect((await findStoreSettings()).featuredProductId).toBeNull();

    // The form was still open when the Product was deleted.
    await updateStoreSettings({ ...empty, name: "הבית", featuredProductId });
    expect(await findStoreSettings()).toMatchObject({ name: "הבית", featuredProductId: null });
  });

  it("have one row at most", async () => {
    await expectViolation(getDb().insert(storeSettings).values({ id: 2 }), "store_settings_one_row");
  });
});
