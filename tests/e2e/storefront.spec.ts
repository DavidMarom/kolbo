import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";
import { pickImage } from "./pick-image";

test("the homepage features the newest Product, and works on a phone", async ({ page }) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "קטגוריות" }).click();
  await page.getByRole("link", { name: "הוספת קטגוריה" }).click();
  await page.getByLabel("שם הקטגוריה").fill("כלי בית");
  await page.getByRole("button", { name: "שמירת הקטגוריה" }).click();
  await expect(page.getByRole("status")).toContainText("נוספה ומופיעה בחנות");

  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 50, height: 50 } });
  for (const [name, image] of [
    ["קנקן", true],
    ["מגש בלי תמונה", false],
  ] as const) {
    await page.goto("/admin/products/new");
    await page.getByLabel("שם המוצר").fill(name);
    await page.getByLabel("מחיר בשקלים").fill("60");
    await page.getByLabel("כלי בית").check();
    if (image) {
      await pickImage(page, { name: "jug.png", mimeType: "image/png", buffer: png });
      await expect(page.getByRole("button", { name: "עריכת התמונה" })).toBeVisible();
    }
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByRole("status")).toBeVisible();
  }

  await page.setViewportSize({ width: 360, height: 740 });
  await page.goto("/");
  const featured = page.getByRole("region", { name: "קנקן" });
  await expect(featured).toContainText("60.00");
  const products = page.getByRole("region", { name: "המוצרים שלנו" });
  await expect(products.getByRole("link", { name: "מגש בלי תמונה" })).toBeVisible();
  await expect(products.getByRole("link", { name: "קנקן" })).toHaveCount(0);

  await page.getByRole("link", { name: "כלי בית" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("כלי בית");
  await expect(page.getByRole("link", { name: "כלי בית" })).toHaveAttribute("aria-current", "page");
  await page.getByRole("link", { name: "קנקן" }).click();
  await expect(page.getByRole("button", { name: "הוספה לעגלה" })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
});

test("a Merchant chooses the Featured Product", async ({ page }) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("link", { name: "הגדרות" })).toBeVisible();

  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 50, height: 50 } });
  for (const name of ["כד ותיק", "כד חדש", "כד בלי תמונה"]) {
    await page.goto("/admin/products/new");
    await page.getByLabel("שם המוצר").fill(name);
    await page.getByLabel("מחיר בשקלים").fill("60");
    if (name !== "כד בלי תמונה") {
      await pickImage(page, { name: "jug.png", mimeType: "image/png", buffer: png });
      await expect(page.getByRole("button", { name: "עריכת התמונה" })).toBeVisible();
    }
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByRole("status")).toBeVisible();
  }

  const field = page.getByLabel("המוצר בתמונה הגדולה");
  const choose = async (label: string) => {
    await page.goto("/admin/settings");
    await field.selectOption({ label });
    await page.getByRole("button", { name: "שמירת ההגדרות" }).click();
    await expect(page.getByRole("status")).toContainText("נשמרו");
    await expect(field.locator("option:checked")).toHaveText(label);
    await page.goto("/");
  };

  await page.goto("/");
  await expect(page.getByRole("region", { name: "כד חדש" })).toContainText("חדש בחנות");

  await test.step("a mistake in another field keeps the choice", async () => {
    await page.goto("/admin/settings");
    await field.selectOption({ label: "כד ותיק" });
    await page.getByLabel("שם החנות").fill("א".repeat(61));
    await page.getByRole("button", { name: "שמירת ההגדרות" }).click();
    await expect(page.getByText("עד 60 תווים")).toBeVisible();
    await expect(field.locator("option:checked")).toHaveText("כד ותיק");
  });

  await choose("כד ותיק");
  await expect(page.getByRole("region", { name: "כד ותיק" })).toContainText("מומלץ בחנות");
  const products = page.getByRole("region", { name: "המוצרים שלנו" });
  await expect(products.getByRole("link", { name: "כד חדש" })).toBeVisible();
  await expect(products.getByRole("link", { name: "כד ותיק" })).toHaveCount(0);

  await choose("כד בלי תמונה (אין תמונה)");
  await expect(page.getByRole("region", { name: "כד חדש" })).toBeVisible();

  await choose("המוצר האחרון שעלה");
  await expect(page.getByRole("region", { name: "כד חדש" })).toBeVisible();
});

test("a Merchant puts a banner at the top of the homepage", async ({ page }) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הוספת מוצר" }).click();
  await page.getByLabel("שם המוצר").fill("סלסלת קש");
  await page.getByLabel("מחיר בשקלים").fill("60");
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 50, height: 50 } });
  await pickImage(page, { name: "basket.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("button", { name: "עריכת התמונה" })).toBeVisible();
  await page.getByRole("button", { name: "שמירת המוצר" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  const enabled = page.getByLabel("להציג באנר משלי");
  const title = page.getByLabel("כותרת הבאנר");
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });
  const saved = page.getByRole("status");
  const banner = page.getByRole("region", { name: "קיץ בבית" });
  const featured = page.getByRole("region", { name: "סלסלת קש" });

  await test.step("it can't be on without an image and a title", async () => {
    await page.goto("/admin/settings");
    await enabled.check();
    await page.getByLabel("לאן הכפתור מוביל").selectOption({ label: "סלסלת קש" });
    await save.click();
    await expect(page.getByText("צריך להוסיף תמונה")).toBeVisible();
    await expect(page.getByText("צריך למלא כותרת.")).toBeVisible();
    await expect(enabled).toBeChecked();
    await page.getByRole("button", { name: "הוספת תמונה לבאנר" }).click();
    await pickImage(page, { name: "banner.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("button", { name: "עריכת תמונת הבאנר" })).toBeVisible();
    await title.fill("קיץ בבית");
    await page.getByLabel("טקסט הבאנר").fill("הגיעו דברים חדשים");
    await page.getByLabel("הכיתוב על הכפתור").fill("לסלסלה");
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await expect(enabled).toBeChecked();
  });

  await test.step("it takes the place of the Featured Product, in every Theme", async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const name of ["קטלוג", "צבעוני", "שקט"]) {
      await page.goto("/admin/settings");
      await page.getByRole("radio", { name }).check();
      await save.click();
      await expect(saved).toContainText("נשמרו");
      await page.goto("/");
      await expect(banner).toContainText("הגיעו דברים חדשים");
      await expect(featured).toHaveCount(0);
      await expect(page.getByRole("listitem").filter({ hasText: "סלסלת קש" })).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    }
    await banner.getByRole("link", { name: "לסלסלה" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("סלסלת קש");
  });

  await test.step("turning it off brings the Featured Product back and keeps the banner", async () => {
    await page.goto("/admin/settings");
    await enabled.uncheck();
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await expect(title).toHaveValue("קיץ בבית");
    await expect(page.getByRole("button", { name: "עריכת תמונת הבאנר" })).toBeVisible();
    await page.goto("/");
    await expect(featured).toBeVisible();
    await expect(banner).toHaveCount(0);
  });
});
