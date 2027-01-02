import { beforeEach, describe, expect, it } from "vitest";
import { createCategory, deleteCategory } from "@/catalog/categories";
import { createProduct, deleteProduct } from "@/catalog/products";
import { getDb } from "@/db";
import { images, storeSettings } from "@/db/schema";
import { defaultFonts, fontChoices, fontRoles, fontVariables } from "@/store/fonts";
import { themeProductDisplay } from "@/store/product-display";
import { findStoreSettings, updateHomeSections, updateStoreSettings } from "@/store/settings";
import { bannerLinkValue, colorValues, parseSettings, readSettingsForm } from "@/store/settings-input";
import {
  colorVariables,
  DEFAULT_ANNOUNCEMENT_COLOR,
  defaultColors,
  textOn,
  themes,
} from "@/store/themes";
import { expectViolation, resetDb } from "./db";

const empty = {
  name: null,
  theme: "quiet",
  themeColors: {},
  titleFont: null,
  bodyFont: null,
  ...themeProductDisplay,
  featuredProductId: null,
  bannerEnabled: false,
  bannerTitle: null,
  bannerText: null,
  bannerButton: null,
  bannerProductId: null,
  bannerCategoryId: null,
  supportPhone: null,
  supportEmail: null,
  terms: null,
  popupEnabled: false,
  popupTitle: null,
  popupText: null,
  announcementEnabled: false,
  announcementText: null,
  announcementLink: null,
  announcementColor: DEFAULT_ANNOUNCEMENT_COLOR,
} as const;
const emptyForm = {
  name: "",
  theme: "quiet",
  ...colorValues({}),
  titleFont: "",
  bodyFont: "",
  productColumns: "",
  productImageShape: "",
  productCorners: "",
  featuredProductId: "",
  bannerEnabled: "",
  bannerTitle: "",
  bannerText: "",
  bannerButton: "",
  bannerLink: "",
  supportPhone: "",
  supportEmail: "",
  terms: "",
  popupEnabled: "",
  popupTitle: "",
  popupText: "",
  announcementEnabled: "",
  announcementText: "",
  announcementLink: "",
  announcementColor: DEFAULT_ANNOUNCEMENT_COLOR,
};
/** What is set apart from the form's own fields. */
const notInForm = { logoImageId: null, bannerImageId: null, homeSections: null };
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

  it("keeps only the colors that differ from the Theme's own", () => {
    const values = { ...emptyForm, "catalog-primary": "#AA0000", "quiet-secondary": "#00ff00" };
    const themeColors = { quiet: { secondary: "#00ff00" }, catalog: { primary: "#aa0000" } };
    expect(parseSettings(values).input).toEqual({ ...empty, themeColors });
    expect(parseSettings({ ...emptyForm, ...colorValues(themeColors) }).input).toEqual({
      ...empty,
      themeColors,
    });
    for (const color of ["", "red", "#fff", "#ffffff;"]) {
      expect(parseSettings({ ...emptyForm, "quiet-primary": color }).errors).toHaveProperty("colors");
    }
  });

  it("takes only a font that can be chosen for its role", () => {
    const fonts = { titleFont: "suez", bodyFont: "heebo" };
    expect(parseSettings({ ...emptyForm, ...fonts }).input).toEqual({ ...empty, ...fonts });
    const wrong = { titleFont: "comic", bodyFont: "suez" }; // Suez One has no bold, for text.
    expect(parseSettings({ ...emptyForm, ...wrong }).input).toEqual(empty);
  });

  it("takes only the looks of the Product lists that exist", () => {
    const values = { productColumns: "3", productImageShape: "portrait", productCorners: "rounded" };
    expect(parseSettings({ ...emptyForm, ...values }).input).toEqual({
      ...empty,
      ...values,
      productColumns: 3,
    });
    expect(
      parseSettings({
        ...emptyForm,
        productColumns: "7",
        productImageShape: "circle",
        productCorners: "none",
      }).errors,
    ).toEqual({
      productColumns: expect.any(String),
      productImageShape: expect.any(String),
      productCorners: expect.any(String),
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

  it("turns the Entry Pop-up on only when it says something", () => {
    const values = { ...emptyForm, popupTitle: "מבצע", popupText: "עד יום שישי" };
    const content = { popupTitle: "מבצע", popupText: "עד יום שישי" };
    expect(parseSettings(values).input).toEqual({ ...empty, ...content });
    expect(parseSettings({ ...values, popupEnabled: "on" }).input).toEqual({
      ...empty,
      ...content,
      popupEnabled: true,
    });
    expect(parseSettings({ ...emptyForm, popupEnabled: "on", popupText: "שלום" }).errors).toBe(
      undefined,
    );
    expect(parseSettings({ ...emptyForm, popupEnabled: "on" }).errors).toHaveProperty("popupTitle");
    expect(
      parseSettings({ ...emptyForm, popupTitle: "א".repeat(101), popupText: "א".repeat(2001) })
        .errors,
    ).toEqual({
      popupTitle: expect.stringContaining("100"),
      popupText: expect.stringContaining("2,000"),
    });
  });

  it("turns the Homepage Banner on only with a title, and reads where its button leads", () => {
    const id = "0199d3a0-0000-7000-8000-000000000001";
    const values = { ...emptyForm, bannerTitle: "קיץ", bannerButton: "לקולקציה" };
    const content = { bannerTitle: "קיץ", bannerButton: "לקולקציה" };
    expect(parseSettings(values).input).toEqual({ ...empty, ...content });
    expect(
      parseSettings({ ...values, bannerEnabled: "on", bannerLink: bannerLinkValue(id, null) }).input,
    ).toEqual({ ...empty, ...content, bannerEnabled: true, bannerProductId: id });
    expect(parseSettings({ ...values, bannerLink: bannerLinkValue(null, id) }).input).toEqual({
      ...empty,
      ...content,
      bannerCategoryId: id,
    });
    for (const bannerLink of ["product:1", "https://example.com", id]) {
      expect(parseSettings({ ...values, bannerLink }).input).toEqual({ ...empty, ...content });
    }
    expect(parseSettings({ ...emptyForm, bannerEnabled: "on" }).errors).toHaveProperty("bannerTitle");
    expect(
      parseSettings({
        ...emptyForm,
        bannerTitle: "א".repeat(81),
        bannerText: "א".repeat(301),
        bannerButton: "א".repeat(31),
      }).errors,
    ).toEqual({
      bannerTitle: expect.stringContaining("80"),
      bannerText: expect.stringContaining("300"),
      bannerButton: expect.stringContaining("30"),
    });
  });

  it("turns the Announcement Bar on only when it says something", () => {
    const values = { ...emptyForm, announcementText: "משלוח חינם", announcementColor: "#AA0000" };
    const content = { announcementText: "משלוח חינם", announcementColor: "#aa0000" };
    expect(parseSettings(values).input).toEqual({ ...empty, ...content });
    expect(parseSettings({ ...values, announcementEnabled: "on" }).input).toEqual({
      ...empty,
      ...content,
      announcementEnabled: true,
    });
    for (const wrong of [
      { announcementEnabled: "on", announcementText: "" },
      { announcementText: "א".repeat(151) },
    ]) {
      expect(parseSettings({ ...values, ...wrong }).errors).toHaveProperty("announcementText");
    }
    expect(parseSettings({ ...values, announcementColor: "red" }).errors).toHaveProperty(
      "announcementColor",
    );
  });

  it("links the Announcement Bar only to a page", () => {
    for (const announcementLink of [
      "/",
      "/products/צעיף",
      "https://example.com/a?b=c",
      "HTTP://example.com",
    ]) {
      expect(parseSettings({ ...emptyForm, announcementLink }).input).toEqual({
        ...empty,
        announcementLink,
      });
    }
    for (const announcementLink of [
      "products",
      "www.example.com",
      "//example.com",
      "https://",
      "/a b",
      "javascript:alert(1)",
    ]) {
      expect(parseSettings({ ...emptyForm, announcementLink }).errors).toHaveProperty(
        "announcementLink",
      );
    }
  });

  it("reads the line breaks of the terms as the browser sends them", () => {
    const formData = new FormData();
    formData.set("terms", " כללי\r\n\r\nמשלוחים ");
    expect(readSettingsForm(formData).terms).toBe("כללי\n\nמשלוחים");
  });
});

describe("the colors of a Theme", () => {
  it("get text that can be read on them", () => {
    expect(textOn("#ffffff")).toBe("#000000");
    expect(textOn("#ffe066")).toBe("#000000");
    expect(textOn("#767676")).toBe("#ffffff"); // The lightest gray that white can be read on.
    expect(textOn("#777777")).toBe("#000000");
    for (const { primary } of Object.values(defaultColors)) expect(textOn(primary)).toBe("#ffffff");
  });

  it("change only the Theme they were chosen for", () => {
    const themeColors = { quiet: { primary: "#ffe066" } };
    expect(colorVariables("quiet", themeColors)).toMatchObject({
      "--primary": "#ffe066",
      "--on-primary": "#000000",
      "--primary-line": "#000000",
      "--secondary": defaultColors.quiet.secondary,
    });
    expect(colorVariables("catalog", themeColors)).toEqual(colorVariables("catalog", {}));
  });
});

describe("the fonts", () => {
  it("are the Theme's own until the Merchant chooses, each on its own", () => {
    expect(fontVariables("quiet", { title: null, body: null })).toEqual({
      "--title-font": expect.stringContaining("Frank Ruhl Libre"),
      "--body-font": expect.stringContaining("Assistant"),
    });
    expect(fontVariables("colorful", { title: null, body: "heebo" })).toEqual({
      "--title-font": expect.stringContaining("Rubik"),
      "--body-font": expect.stringContaining("Heebo"),
    });
  });

  it("go back to the Theme's own when Kolbo no longer has the chosen one", () => {
    const own = fontVariables("catalog", { title: null, body: null });
    expect(fontVariables("catalog", { title: "gone", body: "gone" })).toEqual(own);
  });

  it("of each Theme can also be chosen", () => {
    for (const theme of themes) {
      for (const role of fontRoles) {
        expect(fontChoices[role]).toContain(defaultFonts[theme][role]);
      }
    }
  });
});

describe("the settings of the Store", () => {
  beforeEach(resetDb);

  it("are empty before the first save", async () => {
    expect(await findStoreSettings()).toEqual({ ...empty, ...notInForm });
  });

  it("keep, replace and remove the logo, and leave no unused image", async () => {
    await updateStoreSettings({ ...empty, name: "הבית" }, logo);
    const first = await findStoreSettings();
    expect(first).toEqual({ ...empty, name: "הבית", ...notInForm, logoImageId: expect.any(String) });

    await updateStoreSettings({ ...empty, name: "הגינה" });
    expect(await findStoreSettings()).toEqual({
      ...empty,
      name: "הגינה",
      ...notInForm,
      logoImageId: first.logoImageId,
    });

    await updateStoreSettings({ ...empty, name: "הגינה" }, logo);
    expect((await findStoreSettings()).logoImageId).not.toBe(first.logoImageId);
    expect(await getDb().$count(images)).toBe(1);

    await updateStoreSettings(empty, null);
    expect(await findStoreSettings()).toEqual({ ...empty, ...notInForm });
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

  it("keep the colors of every Theme", async () => {
    const input = {
      ...empty,
      themeColors: { quiet: { primary: "#aa0000" }, catalog: { secondary: "#00ff00" } },
    };
    await updateStoreSettings(input);
    expect(await findStoreSettings()).toEqual({ ...input, ...notInForm });
    await updateStoreSettings(empty);
    expect((await findStoreSettings()).themeColors).toEqual({});
  });

  it("keep the fonts", async () => {
    const input = { ...empty, titleFont: "secular", bodyFont: "rubik" } as const;
    await updateStoreSettings(input);
    expect(await findStoreSettings()).toEqual({ ...input, ...notInForm });
  });

  it("keep the look of the Product lists, and go back to the Theme's", async () => {
    const display = {
      productColumns: 3,
      productImageShape: "portrait",
      productCorners: "rounded",
    } as const;
    await updateStoreSettings({ ...empty, ...display });
    expect(await findStoreSettings()).toMatchObject(display);
    await expectViolation(
      getDb().update(storeSettings).set({ productColumns: 7 as 6 }),
      "store_settings_product_columns_valid",
    );
    await updateStoreSettings(empty);
    expect(await findStoreSettings()).toMatchObject(themeProductDisplay);
  });

  it("keep the terms and the customer service details", async () => {
    const input = {
      ...empty,
      supportPhone: "*1234",
      supportEmail: "help@example.com",
      terms: "כללי\n\nמשלוחים",
    };
    await updateStoreSettings(input);
    expect(await findStoreSettings()).toEqual({ ...input, ...notInForm });
    await updateStoreSettings(empty);
    expect(await findStoreSettings()).toEqual({ ...empty, ...notInForm });
  });

  it("keep the content of the Entry Pop-up while it's off", async () => {
    const input = { ...empty, popupEnabled: true, popupTitle: "מבצע", popupText: "א\n\nב" };
    await updateStoreSettings(input);
    expect(await findStoreSettings()).toEqual({ ...input, ...notInForm });
    await updateStoreSettings({ ...input, popupEnabled: false });
    expect(await findStoreSettings()).toMatchObject({ popupEnabled: false, popupTitle: "מבצע" });
    await expectViolation(
      getDb().update(storeSettings).set({ popupEnabled: true, popupTitle: null, popupText: null }),
      "store_settings_popup_enabled_has_content",
    );
  });

  it("keep the content of the Announcement Bar while it's off", async () => {
    const input = {
      ...empty,
      announcementEnabled: true,
      announcementText: "משלוח חינם",
      announcementLink: "/products",
      announcementColor: "#aa0000",
    };
    await updateStoreSettings(input);
    expect(await findStoreSettings()).toEqual({ ...input, ...notInForm });
    await updateStoreSettings({ ...input, announcementEnabled: false });
    expect(await findStoreSettings()).toEqual({
      ...input,
      announcementEnabled: false,
      ...notInForm,
    });
    await expectViolation(
      getDb().update(storeSettings).set({ announcementEnabled: true, announcementText: null }),
      "store_settings_announcement_enabled_has_text",
    );
    await expectViolation(
      getDb().update(storeSettings).set({ announcementLink: "javascript:alert(1)" }),
      "store_settings_announcement_link_valid",
    );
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

  it("keep the Homepage Banner and its image while it's off, apart from the logo", async () => {
    const input = { ...empty, bannerEnabled: true, bannerTitle: "קיץ", bannerText: "א\nב" };
    await updateStoreSettings(input, logo, logo);
    const saved = await findStoreSettings();
    expect(saved).toMatchObject({ ...input, bannerImageId: expect.any(String) });
    expect(saved.bannerImageId).not.toBe(saved.logoImageId);

    await updateStoreSettings({ ...input, bannerEnabled: false }, null);
    expect(await findStoreSettings()).toEqual({
      ...input,
      bannerEnabled: false,
      ...notInForm,
      bannerImageId: saved.bannerImageId,
    });
    expect(await getDb().$count(images)).toBe(1);

    await updateStoreSettings(empty, undefined, null);
    expect(await findStoreSettings()).toEqual({ ...empty, ...notInForm });
    expect(await getDb().$count(images)).toBe(0);
    await expectViolation(
      getDb().update(storeSettings).set({ bannerEnabled: true }),
      "store_settings_banner_enabled_has_title",
    );
  });

  it("lead the banner to every Product once its Product or Category is deleted", async () => {
    const product = await createProduct({
      name: "ספל",
      description: "",
      slug: undefined,
      categoryIds: [],
      variant: { price: 100, compareAtPrice: null },
    });
    const category = await createCategory({ name: "קיץ", slug: undefined, productIds: [] });
    const toProduct = { ...empty, bannerProductId: product!.id };
    const toCategory = { ...empty, bannerCategoryId: category!.id };

    await updateStoreSettings(toProduct);
    expect(await findStoreSettings()).toMatchObject(toProduct);
    await deleteProduct(product!.id);
    expect((await findStoreSettings()).bannerProductId).toBeNull();
    await updateStoreSettings(toCategory);
    expect(await findStoreSettings()).toMatchObject(toCategory);
    await deleteCategory(category!.id);
    expect((await findStoreSettings()).bannerCategoryId).toBeNull();

    // The form was still open when they were deleted.
    await updateStoreSettings(toProduct);
    await updateStoreSettings(toCategory);
    expect(await findStoreSettings()).toEqual({ ...empty, ...notInForm });
  });

  it("keep the homepage apart from the other settings", async () => {
    const sections = [{ kind: "products" as const, visible: true }];
    await updateHomeSections(sections); // Before anything else was saved.
    expect(await findStoreSettings()).toEqual({ ...empty, ...notInForm, homeSections: sections });
    await updateStoreSettings({ ...empty, name: "הבית" });
    expect(await findStoreSettings()).toMatchObject({ name: "הבית", homeSections: sections });
  });

  it("have one row at most", async () => {
    await expectViolation(getDb().insert(storeSettings).values({ id: 2 }), "store_settings_one_row");
  });
});
