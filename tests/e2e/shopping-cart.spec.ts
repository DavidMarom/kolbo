import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, STORE_URL } from "./config";

test("a Customer fills a Cart, changes it and empties it", async ({ page, browser }) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("link", { name: "הוספת מוצר" })).toBeVisible();
  for (const [name, price] of [
    ["כובע קש", "50"],
    ["צעיף צמר", "80.50"],
  ] as const) {
    await page.goto("/admin/products/new");
    await page.getByLabel("שם המוצר").fill(name);
    await page.getByLabel("מחיר בשקלים").fill(price);
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByRole("status")).toBeVisible();
  }

  // The Customer uses another browser than the Merchant.
  const customer = await browser.newPage({ baseURL: STORE_URL });
  const cartLink = customer.getByRole("navigation", { name: "ראשי" }).getByRole("link", {
    name: "עגלת קניות",
  });
  const total = customer.getByText("סה״כ");

  await test.step("two Products are added", async () => {
    await customer.goto("/cart");
    await expect(customer.getByText("העגלה ריקה")).toBeVisible();
    await customer.getByRole("link", { name: "לכל המוצרים" }).click();
    await customer.getByRole("link", { name: "כובע קש" }).click();
    await customer.getByRole("button", { name: "הגדלת הכמות" }).click();
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(customer.getByRole("status")).toContainText("הכמות בעגלה: 2");
    await expect(cartLink).toHaveText("עגלת קניות (2)");
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(customer.getByRole("status")).toContainText("הכמות בעגלה: 4");

    await customer.getByRole("link", { name: "כל המוצרים", exact: true }).click();
    await customer.getByRole("link", { name: "צעיף צמר" }).click();
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await customer.getByRole("link", { name: "מעבר לעגלה" }).click();
    await expect(total).toContainText("280.50");
  });

  await test.step("quantities are changed, and kept after a reload", async () => {
    const hats = customer.getByLabel("כמות: כובע קש", { exact: true });
    await hats.fill("10");
    await hats.press("Enter");
    await expect(total).toContainText("580.50");
    // Clicked faster than the server answers.
    const less = customer.getByRole("button", { name: "הפחתת הכמות: כובע קש" });
    for (let i = 0; i < 3; i++) await less.click();
    await expect(hats).toHaveValue("7");
    await expect(total).toContainText("430.50");
    await hats.fill("אבג");
    await hats.blur();
    await expect(hats).toHaveValue("7");
    await customer.reload();
    await expect(hats).toHaveValue("7");
    await expect(cartLink).toHaveText("עגלת קניות (8)");
  });

  await test.step("a quantity is lowered to what is in stock", async () => {
    await page.goto("/admin/products");
    await page.getByRole("link", { name: "עריכה: כובע קש" }).click();
    await page.getByLabel("כמות במלאי").fill("3");
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByRole("status")).toBeVisible();
    await customer.reload();
    const hats = customer.getByLabel("כמות: כובע קש", { exact: true });
    await expect(hats).toHaveValue("3");
    await expect(customer.getByText("אין במלאי מספיק יחידות")).toBeVisible();
    await expect(total).toContainText("230.50");
    await hats.fill("50");
    await hats.press("Enter");
    await expect(hats).toHaveValue("3");
  });

  await test.step("a Product that went Out of Stock isn't in the total", async () => {
    await page.goto("/admin/products");
    await page.getByRole("link", { name: "עריכה: כובע קש" }).click();
    await page.getByLabel("כמות במלאי").fill("0");
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByRole("status")).toBeVisible();
    await customer.reload();
    await expect(customer.getByText("אזל מהמלאי", { exact: true })).toBeVisible();
    await expect(total).toContainText("80.50");
    await expect(total).not.toContainText("230.50");
  });

  await test.step("removing says what was removed", async () => {
    await customer.getByRole("button", { name: "הסרה: כובע קש" }).click();
    await expect(customer.getByText("הוסר מהעגלה: כובע קש")).toBeFocused();
    await customer.getByRole("button", { name: "הסרה: צעיף צמר" }).click();
    await expect(customer.getByText("הוסר מהעגלה: צעיף צמר")).toBeFocused();
    await expect(customer.getByText("העגלה ריקה")).toBeVisible();
    await expect(cartLink).toHaveText("עגלת קניות");
  });
});
