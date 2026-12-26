import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, STORE_URL } from "./config";

test("a Customer fills in details and shipping, and nothing says they paid", async ({
  page,
  browser,
}) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("link", { name: "הוספת מוצר" })).toBeVisible();
  await page.goto("/admin/products/new");
  await page.getByLabel("שם המוצר").fill("מטרייה");
  await page.getByLabel("מחיר בשקלים").fill("100");
  await page.getByRole("button", { name: "שמירת המוצר" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  const customer = await browser.newPage({ baseURL: STORE_URL });
  const summary = customer.getByRole("region", { name: "מה בהזמנה" });
  const next = customer.getByRole("button", { name: "המשך לסיכום" });

  await test.step("without a Shipping Method there is no way to order", async () => {
    await customer.goto("/checkout");
    await expect(customer.getByText("העגלה ריקה")).toBeVisible();
    await customer.goto("/products/מטרייה");
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await customer.getByRole("link", { name: "מעבר לעגלה" }).click();
    await customer.getByRole("link", { name: "המשך לפרטים ומשלוח" }).click();
    await expect(customer.getByText("לא הוגדרו אפשרויות משלוח")).toBeVisible();
  });

  await test.step("the Merchant adds Shipping Methods", async () => {
    await page.getByRole("link", { name: "משלוחים" }).click();
    await page.getByRole("link", { name: "הוספת שיטת משלוח" }).click();
    await page.getByLabel("איסוף עצמי").check();
    await page.getByRole("button", { name: "שמירת שיטת המשלוח" }).click();
    await expect(page.getByRole("alert").first()).toContainText("לא נשמרה");
    await expect(page.getByLabel("איסוף עצמי")).toBeChecked();
    await page.getByLabel("שם").fill("איסוף עצמי מהחנות");
    await page.getByLabel("מחיר בשקלים").fill("0");
    await page.getByRole("button", { name: "שמירת שיטת המשלוח" }).click();
    await expect(page.getByRole("status")).toContainText("נוספה");

    await page.getByRole("link", { name: "הוספת שיטת משלוח" }).click();
    await page.getByLabel("שם").fill("שליח עד הבית");
    await page.getByLabel("מחיר בשקלים").fill("30");
    await page.getByLabel("חינם בקנייה מעל").fill("250");
    await page.getByRole("button", { name: "שמירת שיטת המשלוח" }).click();
    await expect(page.getByRole("status")).toContainText("שליח עד הבית");
  });

  await test.step("mistakes are marked, and what was typed stays", async () => {
    await customer.reload();
    await expect(customer.getByLabel("עיר או יישוב")).toBeHidden();
    await customer.getByRole("radio", { name: "שליח עד הבית" }).check();
    await expect(summary).toContainText("130.00");
    await customer.getByLabel("שם מלא").fill("דנה כהן");
    await customer.getByLabel("טלפון").fill("123");
    await customer.getByLabel("מייל").fill("dana@example.com");
    await customer.getByLabel("רחוב ומספר בית").fill("הרצל 1");
    await next.click();
    await expect(customer.getByLabel("טלפון")).toBeFocused();
    await expect(customer.getByText("צריך למלא עיר או יישוב.")).toBeVisible();
    await expect(customer.getByRole("radio", { name: "שליח עד הבית" })).toBeChecked();
    await expect(customer.getByLabel("שם מלא")).toHaveValue("דנה כהן");
    await customer.getByLabel("טלפון").fill("+972 50-123-4567");
    await customer.getByLabel("עיר או יישוב").fill("חיפה");
  });

  await test.step("a price that changed meanwhile is shown before going on", async () => {
    await page.goto("/admin/products");
    await page.getByRole("link", { name: "עריכה: מטרייה" }).click();
    await page.getByLabel("מחיר בשקלים").fill("120");
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByRole("status")).toBeVisible();
    await next.click();
    await expect(customer.getByText("העגלה או המחירים השתנו")).toBeFocused();
    await expect(summary).toContainText("150.00");
    await next.click();
  });

  await test.step("the payment step shows the Order and has an error in place of payment", async () => {
    await expect(customer).toHaveURL(/\/checkout\/payment$/);
    await expect(customer.getByRole("alert").first()).toContainText("אי אפשר לשלם באתר כרגע");
    await expect(customer.locator("iframe")).toHaveCount(0);
    await expect(customer.getByText("0501234567")).toBeVisible();
    await expect(customer.getByText("הרצל 1, חיפה")).toBeVisible();
    await expect(summary).toContainText("150.00");
    await expect(customer.getByRole("link", { name: "עגלת קניות (1)" })).toBeVisible();
  });

  await test.step("the Customer goes back, and changes to self-pickup", async () => {
    await customer.getByRole("link", { name: "שינוי הפרטים או המשלוח" }).click();
    await expect(customer.getByLabel("עיר או יישוב")).toHaveValue("חיפה");
    await customer.getByRole("radio", { name: "איסוף עצמי מהחנות" }).check();
    await expect(customer.getByLabel("עיר או יישוב")).toBeHidden();
    await next.click();
    await expect(customer).toHaveURL(/\/checkout\/payment$/);
    await expect(summary).toContainText("איסוף עצמי מהחנות");
    await expect(customer.getByText("הרצל 1")).toHaveCount(0);
    await expect(summary).toContainText("120.00");
  });

  await test.step("a quantity typed right before going on counts, and earns free shipping", async () => {
    await customer.goto("/cart");
    await customer.getByLabel("כמות: מטרייה", { exact: true }).fill("3");
    await customer.getByRole("link", { name: "המשך לפרטים ומשלוח" }).click();
    await expect(summary).toContainText("360.00");
    await customer.getByRole("radio", { name: "שליח עד הבית" }).check();
    await expect(summary).toContainText("חינם");
  });

  await test.step("another browser doesn't see the Order", async () => {
    const other = await browser.newPage({ baseURL: STORE_URL });
    await other.goto("/checkout/payment");
    await expect(other).toHaveURL(/\/cart$/);
    await other.close();
  });
});
