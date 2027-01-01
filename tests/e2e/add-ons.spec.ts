import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, STORE_URL } from "./config";

test("a Merchant attaches Add-ons to a Product, and a Customer gets them at a discount", async ({
  page,
  browser,
}) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("link", { name: "הוספת מוצר" })).toBeVisible();
  const save = page.getByRole("button", { name: "שמירת המוצר" });
  const color = page.getByRole("group", { name: "צבע", exact: true });

  await test.step("Add-ons are chosen in the Product form, and a mistake loses nothing", async () => {
    for (const [name, price, colors] of [
      ["כיסוי עור", "50", ["שחור", "כחול"]],
      ["כבל טעינה", "30", []],
    ] as const) {
      await page.goto("/admin/products/new");
      await page.getByLabel("שם המוצר").fill(name);
      await page.getByLabel("מחיר בשקלים").fill(price);
      for (const value of colors) await color.getByRole("button", { name: value }).click();
      await save.click();
      await expect(page.getByRole("status")).toBeVisible();
    }
    await page.goto("/admin/products/new");
    await page.getByLabel("שם המוצר").fill("טלפון חכם");
    await page.getByLabel("מחיר בשקלים").fill("1000");
    const add = page.getByRole("button", { name: "הוספת מוצר נלווה" });
    await add.click();
    await page.getByLabel("מוצר נלווה 1", { exact: true }).selectOption("כיסוי עור");
    await page.getByLabel("הנחה באחוזים").fill("20");
    await add.click();
    await page.getByLabel("מוצר נלווה 2", { exact: true }).selectOption("כבל טעינה");
    await page.getByLabel("הנחה באחוזים").nth(1).fill("200");
    await save.click();
    await expect(page.getByLabel("הנחה באחוזים").nth(1)).toHaveAccessibleDescription(/מ־1 עד 100/);
    await expect(page.getByLabel("מוצר נלווה 1", { exact: true })).toHaveValue(/.+/);
    await page.getByLabel("הנחה באחוזים").nth(1).fill("10");
    await save.click();
    await expect(page.getByRole("status")).toBeVisible();
    await page.getByRole("link", { name: "עריכה: טלפון חכם" }).click();
    await expect(page.getByLabel("הנחה באחוזים").nth(0)).toHaveValue("20");
    await expect(page.getByLabel("הנחה באחוזים").nth(1)).toHaveValue("10");
  });

  const customer = await browser.newPage({ baseURL: STORE_URL });
  const total = customer.getByText("סה״כ");

  await test.step("the Customer adds them together with the Product", async () => {
    await customer.goto(`/products/${encodeURIComponent("טלפון-חכם")}`);
    const cover = customer.getByRole("checkbox", { name: /כיסוי עור/ });
    await expect(cover).toHaveAccessibleName(/40\.00/);
    await cover.check();
    await customer.getByRole("combobox", { name: "בחירה: כיסוי עור" }).selectOption("כחול");
    await customer.getByRole("checkbox", { name: /כבל טעינה/ }).check();
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(customer.getByRole("status")).toContainText("נוסף גם: כיסוי עור, כבל טעינה.");
    await expect(cover).not.toBeChecked();
    await customer.getByRole("link", { name: "מעבר לעגלה" }).click();
    await expect(customer.getByText("כחול", { exact: true })).toBeVisible();
    // 1000 + 40 + 27
    await expect(total).toContainText("1,067.00");
  });

  await test.step("the discount follows what is in the Cart", async () => {
    await customer.getByRole("button", { name: "הגדלת הכמות: כבל טעינה" }).click();
    await expect(customer.getByText("(על 1 מתוך 2)")).toBeVisible();
    await expect(total).toContainText("1,097.00");
    await customer.getByRole("button", { name: "הסרה: טלפון חכם" }).click();
    await expect(total).toContainText("110.00");
    await expect(customer.getByText("הנחה על מוצר נלווה")).toHaveCount(0);
  });
  await customer.close();

  // The other tests share this Store.
  for (const name of ["טלפון חכם", "כיסוי עור", "כבל טעינה"]) {
    await page.goto("/admin/products");
    await page.getByRole("link", { name: `עריכה: ${name}` }).click();
    await page.getByRole("link", { name: "מחיקת המוצר" }).click();
    await page.getByRole("button", { name: "מחיקת המוצר" }).click();
    await expect(page).toHaveURL(/deleted=1/);
  }
});
