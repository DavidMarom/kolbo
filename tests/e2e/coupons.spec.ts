import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { ADMIN_EMAIL, ADMIN_PASSWORD, E2E_DATABASE_URL, STORE_URL } from "./config";

test("a Merchant adds Coupons, and a Customer uses them in the Cart and the Order", async ({
  page,
  browser,
}) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("link", { name: "הוספת מוצר" })).toBeVisible();
  await page.goto("/admin/products/new");
  await page.getByLabel("שם המוצר").fill("אגרטל");
  await page.getByLabel("מחיר בשקלים").fill("200");
  await page.getByRole("button", { name: "שמירת המוצר" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await page.goto("/admin/shipping/new");
  await page.getByLabel("שם").fill("איסוף מהחנות");
  await page.getByLabel("מחיר בשקלים").fill("0");
  await page.getByLabel("איסוף עצמי").check();
  await page.getByRole("button", { name: "שמירת שיטת המשלוח" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  const context = await browser.newContext({ baseURL: STORE_URL });
  const customer = await context.newPage();
  await customer.goto("/products/אגרטל");
  await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
  await expect(customer.getByRole("status")).toContainText("הכמות בעגלה: 1");
  const row = (text: string) => page.getByRole("row").filter({ hasText: text });
  const codeField = customer.getByLabel("קוד קופון");

  await test.step("without Coupons, the Cart has no field for them", async () => {
    await customer.goto("/cart");
    await expect(customer.getByText("סה״כ")).toContainText("200.00");
    await expect(codeField).toHaveCount(0);
  });

  await test.step("the Merchant adds two, and a mistake loses nothing", async () => {
    await page.getByRole("link", { name: "קופונים" }).click();
    await page.getByRole("link", { name: "הוספת קופון" }).click();
    await page.getByLabel("קוד", { exact: true }).fill("welcome");
    await page.getByLabel("סוג ההנחה").selectOption("סכום בשקלים");
    await page.getByLabel("גובה ההנחה").fill("הרבה");
    await page.getByLabel("בתוקף עד").fill("2099-12-31");
    await page.getByRole("button", { name: "שמירת הקופון" }).click();
    await expect(page.getByLabel("גובה ההנחה")).toHaveAccessibleDescription(/סכום בשקלים/);
    await expect(page.getByLabel("סוג ההנחה")).toHaveValue("amount");
    await page.getByLabel("סוג ההנחה").selectOption("אחוזים");
    await page.getByLabel("גובה ההנחה").fill("10");
    await page.getByLabel("מספר שימושים").fill("100");
    await page.getByRole("button", { name: "שמירת הקופון" }).click();
    await expect(page.getByRole("status")).toContainText("WELCOME");
    await expect(row("WELCOME")).toContainText("31.12.2099");
    await expect(row("WELCOME")).toContainText("0 מתוך 100");

    await page.goto("/admin/coupons/new");
    await page.getByLabel("קוד", { exact: true }).fill("מתנה");
    await page.getByLabel("סוג ההנחה").selectOption("סכום בשקלים");
    await page.getByLabel("גובה ההנחה").fill("500");
    await page.getByLabel("מספר שימושים").fill("5");
    await page.getByRole("button", { name: "שמירת הקופון" }).click();
    await expect(row("מתנה")).toContainText("500.00");
  });

  await test.step("the Customer types a code in the Cart", async () => {
    await customer.goto("/cart");
    await codeField.fill("nope");
    await customer.getByRole("button", { name: "הפעלה" }).click();
    await expect(codeField).toHaveAccessibleDescription(/לא נמצא/);
    await expect(codeField).toHaveValue("nope");
    await codeField.fill("Welcome");
    await customer.getByRole("button", { name: "הפעלה" }).click();
    await expect(customer.getByText("הנחת קופון")).toContainText("20.00");
    await expect(customer.getByText("סה״כ")).toContainText("180.00");
  });

  await test.step("the discount is in the summary and in the Order", async () => {
    await customer.getByRole("link", { name: "המשך לפרטים ומשלוח" }).click();
    await customer.getByRole("radio", { name: "איסוף מהחנות" }).check();
    await customer.getByLabel("שם מלא").fill("תמר גל");
    await customer.getByLabel("טלפון").fill("050-1234567");
    await customer.getByLabel("מייל").fill("customer@example.com");
    await expect(customer.getByText("קופון WELCOME")).toBeVisible();
    await customer.getByRole("button", { name: "המשך לסיכום" }).click();
    await expect(customer).toHaveURL(/\/checkout\/payment$/);
    await expect(customer.getByText("180.00")).toBeVisible();
    await page.goto("/admin/orders");
    await row("תמר גל").getByRole("link").click();
    await expect(row("קופון WELCOME")).toContainText("20.00");
    await expect(row("סה״כ").last()).toContainText("180.00");
  });

  await test.step("a Coupon that was deleted leads back to the Cart, which says so", async () => {
    await page.goto("/admin/coupons");
    await page.getByRole("link", { name: "מחיקה: WELCOME" }).click();
    await page.getByRole("button", { name: "מחיקת הקופון" }).click();
    await expect(page.getByRole("status")).toContainText("נמחק");
    await customer.reload();
    await expect(customer).toHaveURL(/\/cart$/);
    await expect(customer.getByText("הקוד לא נמצא")).toBeVisible();
    await expect(customer.getByText("סה״כ")).toContainText("200.00");
    await customer.getByRole("button", { name: "הסרת הקופון" }).click();
    await expect(codeField).toBeVisible();
  });

  await test.step("one that covers everything completes the Order without paying", async () => {
    await codeField.fill("מתנה");
    await customer.getByRole("button", { name: "הפעלה" }).click();
    await expect(customer.getByText("סה״כ")).toContainText("0.00");
    await customer.getByRole("link", { name: "המשך לפרטים ומשלוח" }).click();
    await customer.getByRole("button", { name: "המשך לסיכום" }).click();
    await customer.getByRole("button", { name: "השלמת ההזמנה" }).click();
    await expect(customer.getByRole("heading", { name: "תודה, ההזמנה התקבלה" })).toBeVisible();
    await expect(customer.getByText("התשלום עבר")).toHaveCount(0);
    await expect(customer.getByRole("link", { name: "עגלת קניות", exact: true })).toBeVisible();
    await page.goto("/admin/coupons");
    await expect(row("מתנה")).toContainText("1 מתוך 5");
    await page.goto("/admin/orders");
    await row("תמר גל").getByRole("link").click();
    await expect(page.getByText("לא היה מה לשלם")).toBeVisible();
  });

  await test.step("the same phone number can't use a Coupon again, however it's typed", async () => {
    await customer.goto("/products/אגרטל");
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(customer.getByRole("status")).toContainText("הכמות בעגלה: 1");
    await customer.goto("/cart");
    await codeField.fill("מתנה");
    await customer.getByRole("button", { name: "הפעלה" }).click();
    await expect(customer.getByText("הנחת קופון")).toBeVisible();
    await customer.getByRole("link", { name: "המשך לפרטים ומשלוח" }).click();
    await customer.getByRole("radio", { name: "איסוף מהחנות" }).check();
    await customer.getByLabel("שם מלא").fill("תמר גל");
    await customer.getByLabel("טלפון").fill("+972 50 123 4567");
    await customer.getByLabel("מייל").fill("customer@example.com");
    await customer.getByRole("button", { name: "המשך לסיכום" }).click();
    const notice = customer.getByText("פעם אחת בלבד");
    await expect(notice).toBeFocused();
    await expect(customer.locator("dt", { hasText: "קופון" })).toHaveCount(0);
    await expect(customer.getByLabel("שם מלא")).toHaveValue("תמר גל");
    await customer.getByRole("button", { name: "המשך לסיכום" }).click();
    await expect(customer).toHaveURL(/\/checkout\/payment$/);
    await expect(customer.locator("dt", { hasText: "קופון" })).toHaveCount(0);
  });
  await context.close();

  // The other tests share this Store, and one of them counts today's sales.
  const sql = postgres(E2E_DATABASE_URL, { max: 1 });
  await sql`delete from order_lines using orders
    where orders.id = order_id and customer_name = 'תמר גל'`;
  await sql`delete from orders where customer_name = 'תמר גל'`;
  await sql.end();
  await page.goto("/admin/coupons");
  await page.getByRole("link", { name: "מחיקה: מתנה" }).click();
  await page.getByRole("button", { name: "מחיקת הקופון" }).click();
  await expect(page).toHaveURL(/deleted=1/);
  await page.goto("/admin/products");
  await page.getByRole("link", { name: "עריכה: אגרטל" }).click();
  await page.getByRole("link", { name: "מחיקת המוצר" }).click();
  await page.getByRole("button", { name: "מחיקת המוצר" }).click();
  await expect(page).toHaveURL(/deleted=1/);
  await page.goto("/admin/shipping");
  await page.getByRole("link", { name: "מחיקה: איסוף מהחנות" }).click();
  await page.getByRole("button", { name: "מחיקת שיטת המשלוח" }).click();
  await expect(page).toHaveURL(/deleted=1/);
});
