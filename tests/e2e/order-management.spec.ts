import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { ADMIN_EMAIL, ADMIN_PASSWORD, E2E_DATABASE_URL, STORE_URL } from "./config";

test("the Merchant sees an Order, fulfills it once Paid, and unpaid ones are cancelled", async ({
  page,
  browser,
}) => {
  const sql = postgres(E2E_DATABASE_URL, { max: 1 });
  await page.goto("/admin/orders");
  await expect(page).toHaveURL(/\/admin\/sign-in$/);
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("link", { name: "הוספת מוצר" })).toBeVisible();
  await page.goto("/admin/products/new");
  await page.getByLabel("שם המוצר").fill("שמיכה");
  await page.getByLabel("מחיר בשקלים").fill("150");
  await page.getByRole("button", { name: "שמירת המוצר" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await page.goto("/admin/shipping/new");
  await page.getByLabel("שם").fill("דואר רשום");
  await page.getByLabel("מחיר בשקלים").fill("20");
  await page.getByRole("button", { name: "שמירת שיטת המשלוח" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  const order = async (name: string) => {
    const context = await browser.newContext({ baseURL: STORE_URL });
    const customer = await context.newPage();
    await customer.goto("/products/שמיכה");
    await customer.getByRole("button", { name: "הגדלת הכמות" }).click();
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(customer.getByRole("status")).toContainText("הכמות בעגלה: 2");
    await customer.goto("/checkout");
    await customer.getByRole("radio", { name: "דואר רשום" }).check();
    await customer.getByLabel("שם מלא").fill(name);
    await customer.getByLabel("טלפון").fill("050-1234567");
    await customer.getByLabel("מייל").fill("customer@example.com");
    await customer.getByLabel("עיר או יישוב").fill("חיפה");
    await customer.getByLabel("רחוב ומספר בית").fill("הרצל 1");
    await customer.getByRole("button", { name: "המשך לסיכום" }).click();
    await expect(customer).toHaveURL(/\/checkout\/payment$/);
    return customer;
  };
  await order("רות לוי");
  const lateCustomer = await order("יוסי כהן");
  const row = (name: string) => page.getByRole("row").filter({ hasText: name });

  await test.step("a new Order waits for payment and can't be fulfilled", async () => {
    await page.getByRole("link", { name: "הזמנות", exact: true }).click();
    await expect(row("רות לוי")).toContainText("ממתינה לתשלום");
    await expect(row("רות לוי")).toContainText("320.00");
    await row("רות לוי").getByRole("link").click();
    await expect(page.getByText("ואין לשלוח אותה")).toBeVisible();
    await expect(page.getByText("0501234567")).toBeVisible();
    await expect(page.getByText("הרצל 1, חיפה")).toBeVisible();
    await expect(page.getByRole("row").filter({ hasText: "שמיכה" })).toContainText("300.00");
    await expect(page.getByRole("link", { name: "סימון שנמסרה או נשלחה" })).toHaveCount(0);
    await page.goto(`${page.url()}/fulfill`);
    await expect(page.getByText("ואין לשלוח אותה")).toBeVisible();
  });

  await test.step("once Paid, the Merchant marks it Fulfilled", async () => {
    // This Store has no Tranzila variables, so the test does what the notification does.
    await sql`update orders set status = 'paid', paid_at = now() where customer_name = 'רות לוי'`;
    const orderUrl = page.url();
    await page.getByRole("link", { name: "מה קורה היום" }).click();
    const today = page.getByRole("region", { name: "מכירות" }).getByText("היום").locator("..");
    await expect(today).toContainText("320.00");
    await expect(today).toContainText("הזמנה אחת");
    await expect(row("יוסי כהן")).toHaveCount(0);
    await row("רות לוי").getByRole("link").click();
    await expect(page).toHaveURL(orderUrl);
    await page.getByRole("link", { name: "סימון שנמסרה או נשלחה" }).click();
    await page.getByRole("button", { name: "כן, נמסרה או נשלחה" }).click();
    await expect(page.getByRole("status")).toContainText("סומנה");
    await expect(page.getByRole("link", { name: "סימון שנמסרה או נשלחה" })).toHaveCount(0);
    await page.getByRole("link", { name: "מה קורה היום" }).click();
    await expect(page.getByText("אין הזמנות שמחכות.")).toBeVisible();
  });

  await test.step("after 24 hours an unpaid Order is cancelled, and its Customer starts over", async () => {
    await sql`update orders set created_at = now() - interval '25 hours' where customer_name = 'יוסי כהן'`;
    await lateCustomer.goto("/checkout/payment");
    await expect(lateCustomer).toHaveURL(/\/checkout$/);
    await page.getByRole("link", { name: "הזמנות", exact: true }).click();
    await expect(row("יוסי כהן")).toContainText("בוטלה, לא שולמה בזמן");
    await page.getByRole("link", { name: /^נמסרה או נשלחה/ }).click();
    await expect(row("רות לוי")).toBeVisible();
    await expect(row("יוסי כהן")).toHaveCount(0);
  });

  await sql.end();
});
