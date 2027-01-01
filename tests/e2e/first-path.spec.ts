import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, STORE_URL } from "./config";

test("a Merchant signs in, adds a Product, and it appears in the storefront", async ({
  page,
  browser,
}) => {
  await test.step("the Admin Panel is closed to anyone who isn't signed in", async () => {
    await page.goto("/admin/products/new");
    await expect(page).toHaveURL("/admin/sign-in");
  });

  await test.step("a wrong password is refused", async () => {
    await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
    await page.getByLabel("סיסמה").fill("wrong-horse-battery");
    await page.getByRole("button", { name: "כניסה" }).click();
    await expect(page.getByText("כתובת המייל או הסיסמה לא נכונות")).toBeVisible();
    await page.goto("/admin/products");
    await expect(page).toHaveURL("/admin/sign-in");
  });

  await test.step("ADMIN_EMAIL and ADMIN_PASSWORD sign in", async () => {
    await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
    await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
    await page.getByRole("button", { name: "כניסה" }).click();
    await expect(page.getByRole("heading", { name: "מה קורה היום" })).toBeVisible();
    await page.getByRole("link", { name: "מוצרים", exact: true }).click();
    await expect(page.getByRole("heading", { name: "מוצרים" })).toBeVisible();
    await expect(page.getByText("עדיין אין מוצרים בחנות.")).toBeVisible();
  });

  await test.step("a mistake is explained and nothing typed is lost", async () => {
    await page.getByRole("link", { name: "הוספת מוצר" }).click();
    await page.getByLabel("שם המוצר").fill("חולצה כחולה");
    await page.getByLabel("תיאור").fill("חולצת כותנה.\nכביסה ב-30 מעלות.");
    await page.getByLabel("מחיר בשקלים").fill("49,90");
    await page.getByLabel("מחיר לפני הנחה").fill("69.90");
    await page.getByLabel("כמות במלאי").fill("חמש");
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByLabel("מחיר בשקלים")).toHaveAccessibleDescription(/49\.90/);
    await expect(page.getByLabel("שם המוצר")).toHaveValue("חולצה כחולה");
    await expect(page.getByLabel("כמות במלאי")).toHaveValue("חמש");
    await expect(page.getByLabel("כמות במלאי")).toHaveAccessibleDescription(/מספר שלם/);
  });

  await test.step("the Product is saved", async () => {
    await page.getByLabel("כמות במלאי").fill("5");
    await page.getByLabel("מחיר בשקלים").fill("49.90");
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByRole("status")).toContainText("נוסף ומופיע בחנות");
    await expect(page.getByRole("row", { name: /חולצה כחולה/ })).toContainText("5 במלאי");
  });

  await test.step("a Customer sees the Product in the storefront", async () => {
    const customer = await browser.newPage({ baseURL: STORE_URL });
    await customer.goto("/");
    await customer.getByRole("link", { name: "לכל המוצרים" }).click();
    await expect(customer.getByRole("heading", { name: "מוצרים" })).toBeVisible();
    await customer.getByRole("link", { name: "חולצה כחולה" }).click();
    await expect(customer).toHaveURL(`/products/${encodeURIComponent("חולצה-כחולה")}`);
    await expect(customer.getByRole("heading", { name: "חולצה כחולה" })).toBeVisible();
    await expect(customer.getByText("49.90")).toBeVisible();
    await expect(customer.locator("del")).toContainText("69.90");
    await expect(customer.getByText("כביסה ב-30 מעלות.")).toBeVisible();
    await expect(customer.locator("html")).toHaveAttribute("dir", "rtl");
    await customer.close();
  });

  await test.step("signing out closes the Admin Panel", async () => {
    await page.getByRole("button", { name: "יציאה" }).click();
    await expect(page).toHaveURL("/admin/sign-in");
    await page.goto("/admin/products");
    await expect(page).toHaveURL("/admin/sign-in");
  });
});
