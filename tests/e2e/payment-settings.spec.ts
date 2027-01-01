import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { ADMIN_EMAIL, ADMIN_PASSWORD, E2E_DATABASE_URL, PAYING_STORE_URL } from "./config";

// The other tests share the database, and expect the connection that their Store has in env.
test.afterAll(async () => {
  const sql = postgres(E2E_DATABASE_URL, { max: 1 });
  await sql`delete from tranzila_settings`;
  await sql.end();
});

test("the Merchant connects Tranzila in the Admin Panel, changes it and deletes it", async ({
  page,
}) => {
  const terminal = page.getByLabel("שם המסוף");
  const appKey = page.getByLabel("מפתח API (App Key)");
  const secret = page.getByLabel("מפתח סודי (Secret)");
  const save = page.getByRole("button", { name: "שמירת הפרטים" });
  const cannotPay = page.getByText("לקוחות עוד לא יכולים לשלם באתר.");

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("heading", { name: "מה קורה היום" })).toBeVisible();

  await test.step("the Orders screen leads there while payment is off", async () => {
    await page.goto("/admin/orders");
    await expect(cannotPay).toBeVisible();
    await page.getByRole("link", { name: "למלא את הפרטים של טרנזילה" }).click();
    await expect(page.getByRole("heading", { name: "תשלום" })).toBeVisible();
    await expect(cannotPay).toBeVisible();
  });

  await test.step("a missing secret is explained, and the rest isn't lost", async () => {
    await terminal.fill("myshop");
    await appKey.fill("first-key");
    await save.click();
    await expect(secret).toHaveAccessibleDescription(/צריך למלא את המפתח הסודי/);
    await expect(terminal).toHaveValue("myshop");
  });

  await test.step("saving turns payment on, and the secret isn't in the page", async () => {
    await secret.fill("top-secret-value");
    await save.click();
    await expect(page.getByRole("status")).toContainText("הפרטים נשמרו");
    await page.reload();
    await expect(terminal).toHaveValue("myshop");
    await expect(appKey).toHaveValue("first-key");
    await expect(secret).toHaveValue("");
    expect(await page.content()).not.toContain("top-secret-value");
    await page.goto("/admin/orders");
    await expect(cannotPay).toBeHidden();
  });

  await test.step("the terminal can change alone, but a new app key needs its secret", async () => {
    await page.goto("/admin/payment");
    await terminal.fill("othershop");
    await save.click();
    await expect(page.getByRole("status")).toBeVisible();
    await appKey.fill("second-key");
    await save.click();
    await expect(secret).toHaveAccessibleDescription(/צריך למלא גם את המפתח הסודי שלו/);
    await page.reload();
    await expect(terminal).toHaveValue("othershop");
    await expect(appKey).toHaveValue("first-key");
  });

  await test.step("after deleting, only a Store with the env variables can take payments", async () => {
    await page.getByRole("link", { name: "מחיקת הפרטים השמורים" }).click();
    await expect(page.getByText("לקוחות לא יוכלו לשלם באתר")).toBeVisible();
    await page.getByRole("button", { name: "מחיקת הפרטים" }).click();
    await expect(page.getByRole("status")).toContainText("הפרטים נמחקו");
    await expect(cannotPay).toBeVisible();
    await page.goto(`${PAYING_STORE_URL}/admin/payment`);
    await expect(page.getByText("כרגע החנות משתמשת בפרטים שהוגדרו בשרת")).toBeVisible();
    await expect(terminal).toHaveValue("test");
  });
});
