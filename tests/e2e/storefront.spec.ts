import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";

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
      await page
        .getByLabel("תמונה (לא חובה)")
        .setInputFiles({ name: "jug.png", mimeType: "image/png", buffer: png });
      await expect(page.getByRole("img", { name: "תמונת המוצר" })).toBeVisible();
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
      await page
        .getByLabel("תמונה (לא חובה)")
        .setInputFiles({ name: "jug.png", mimeType: "image/png", buffer: png });
      await expect(page.getByRole("img", { name: "תמונת המוצר" })).toBeVisible();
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
