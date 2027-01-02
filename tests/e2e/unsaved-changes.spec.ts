import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";

test("a Merchant is asked about unsaved changes before leaving a form", async ({ page }) => {
  const popup = page.getByRole("dialog", { name: "יש שינויים שלא נשמרו" });
  const saveAndLeave = popup.getByRole("button", { name: "שמירה", exact: true });
  const leave = popup.getByRole("button", { name: "ללא שמירה" });
  const save = page.getByRole("button", { name: "שמירת המוצר" });
  const name = page.getByLabel("שם המוצר");
  const price = page.getByLabel("מחיר בשקלים");
  const menu = (link: string) =>
    page.getByRole("navigation", { name: "ניהול החנות" }).getByRole("link", { name: link });
  const openProduct = async (product: string) => {
    await page.goto("/admin/products");
    await page.getByRole("link", { name: `עריכה: ${product}` }).click();
    await expect(name).toHaveValue(product);
  };

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הוספת מוצר" }).click();

  await test.step("the button works only while something is different", async () => {
    await expect(save).toBeDisabled();
    await name.fill("שרפרף");
    await expect(save).toBeEnabled();
    await name.fill("");
    await expect(save).toBeDisabled();
    const red = page.getByRole("button", { name: "אדום" });
    await red.click();
    await expect(save).toBeEnabled();
    await red.click();
    await expect(save).toBeDisabled();
  });

  await test.step("with no changes, leaving asks nothing", async () => {
    await menu("הזמנות").click();
    await expect(page).toHaveURL("/admin/orders");
    await page.goBack();
  });

  await test.step("saving from the pop-up stays when there is something to fix", async () => {
    await name.fill("שרפרף");
    await menu("קופונים").click();
    await expect(popup).toBeVisible();
    await saveAndLeave.click();
    await expect(popup).toBeHidden();
    await expect(page.getByText("המוצר לא נשמר")).toBeVisible();
    await expect(page).toHaveURL("/admin/products/new");
    await expect(name).toHaveValue("שרפרף");
  });

  await test.step("saving from the pop-up goes where the Merchant was going", async () => {
    await price.fill("70");
    await menu("קופונים").click();
    await saveAndLeave.click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("קופונים");
    await expect(page).toHaveURL("/admin/coupons");
    await openProduct("שרפרף");
    await expect(price).toHaveValue("70.00");
    await expect(save).toBeDisabled();
  });

  await test.step("closing the pop-up stays, and leaving without saving changes nothing", async () => {
    await price.fill("80");
    await menu("הגדרות").click();
    await page.keyboard.press("Escape");
    await expect(popup).toBeHidden();
    await expect(price).toHaveValue("80");
    await menu("הגדרות").click();
    await leave.click();
    await expect(page).toHaveURL("/admin/settings");
    await openProduct("שרפרף");
    await expect(price).toHaveValue("70.00");
  });

  await test.step("the browser's back button asks too", async () => {
    await price.click();
    await page.keyboard.press("End");
    await page.keyboard.type("1");
    await page.evaluate(() => history.back());
    await expect(popup).toBeVisible();
    await leave.click();
    await expect(page).toHaveURL("/admin/products");
    await expect(popup).toBeHidden();
  });

  await test.step("settings that were just saved can be saved again on the way out", async () => {
    await page.goto("/admin/settings");
    const phone = page.getByLabel("טלפון של שירות הלקוחות");
    const saveSettings = page.getByRole("button", { name: "שמירת ההגדרות" });
    await phone.fill("03-1111111");
    await saveSettings.click();
    await expect(page.getByRole("status")).toContainText("נשמרו");
    await expect(saveSettings).toBeDisabled();
    await phone.fill("");
    await menu("מוצרים").click();
    await saveAndLeave.click();
    await expect(page).toHaveURL("/admin/products");
    await menu("הגדרות").click();
    await expect(phone).toHaveValue("");
  });

  await test.step("signing out asks too, and saves first", async () => {
    await openProduct("שרפרף");
    await price.fill("90");
    await page.getByRole("button", { name: "יציאה" }).click();
    await saveAndLeave.click();
    await expect(page).toHaveURL("/admin/sign-in");
    await page.goto("/products/שרפרף");
    await expect(page.getByText("90.00")).toBeVisible();
  });
});
