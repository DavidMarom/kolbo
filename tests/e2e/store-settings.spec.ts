import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";

test("a Merchant sets the Store's name and logo, and removes them", async ({ page }) => {
  const header = page.getByRole("banner");
  const footer = page.getByRole("contentinfo");
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });
  const saved = page.getByRole("status");

  await test.step("without a name, the storefront says כלבו", async () => {
    await page.goto("/");
    await expect(header.getByRole("link", { name: "כלבו" })).toBeVisible();
    await expect(page).toHaveTitle("כלבו");
  });

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הגדרות" }).click();

  await test.step("the name shows all over the storefront", async () => {
    await page.getByLabel("שם החנות").fill("א".repeat(61));
    await save.click();
    await expect(page.getByText("עד 60 תווים")).toBeVisible();
    await page.getByLabel("שם החנות").fill("הבית של דנה");
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await page.getByRole("link", { name: "מעבר לחנות" }).click();
    await expect(header.getByRole("link", { name: "הבית של דנה" })).toHaveText("הבית של דנה");
    await expect(footer).toHaveText("הבית של דנה");
    await expect(page).toHaveTitle("מוצרים | הבית של דנה");
    await page.goto("/");
    await expect(page).toHaveTitle("הבית של דנה");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("הבית של דנה");
  });

  await test.step("the logo takes the place of the name in the header", async () => {
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: 600, height: 100 } });
    await page.goto("/admin/settings");
    await page
      .getByLabel("לוגו")
      .setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("img", { name: "הלוגו" })).toBeVisible();
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await expect(page.getByLabel("שם החנות")).toHaveValue("הבית של דנה");
    await expect(page.getByRole("img", { name: "הלוגו" })).toHaveAttribute("src", /^\/images\//);

    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/");
    const logo = header.getByRole("img", { name: "הבית של דנה" });
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(600);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await expect(footer).toHaveText("הבית של דנה");
  });

  await test.step("both can be removed", async () => {
    await page.goto("/admin/settings");
    await page.getByLabel("שם החנות").fill("");
    await page.getByRole("button", { name: "הסרת התמונה" }).click();
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await page.goto("/");
    await expect(header.getByRole("link", { name: "כלבו" })).toHaveText("כלבו");
  });
});
