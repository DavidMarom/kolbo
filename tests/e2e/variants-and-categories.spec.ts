import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";

test("a Merchant adds options and a Category, and a Customer chooses a Variant", async ({
  page,
}) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();

  await test.step("a Category is added", async () => {
    await page.getByRole("link", { name: "קטגוריות" }).click();
    await page.getByRole("link", { name: "הוספת קטגוריה" }).click();
    await page.getByLabel("שם הקטגוריה").fill("בגדי ים");
    await page.getByRole("button", { name: "שמירת הקטגוריה" }).click();
    await expect(page.getByRole("status")).toContainText("נוספה ומופיעה בחנות");
  });

  await test.step("a Product is added to it, and a mistake doesn't lose the choice", async () => {
    await page.getByRole("link", { name: "מוצרים", exact: true }).click();
    await page.getByRole("link", { name: "הוספת מוצר" }).click();
    await page.getByLabel("שם המוצר").fill("בגד ים");
    await page.getByLabel("בגדי ים").check();
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByText("המוצר לא נשמר")).toBeVisible();
    await expect(page.getByLabel("בגדי ים")).toBeChecked();
    await page.getByLabel("מחיר בשקלים").fill("100");
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await page.getByRole("link", { name: "עריכה: בגד ים" }).click();
    await page.getByRole("link", { name: "הוספת אפשרות אחרת" }).click();
  });

  await test.step("options make a Variant for each combination", async () => {
    const size = page.getByRole("group", { name: "אפשרות 1" });
    await size.getByLabel("שם האפשרות").fill("מידה");
    await size.getByLabel("ערכים חדשים").fill("S, M");
    await size.getByLabel("ערכים חדשים").press("Enter");
    await expect(size.getByLabel("ערך 2")).toHaveValue("M");
    await page.getByRole("button", { name: "הוספת אפשרות" }).click();
    const color = page.getByRole("group", { name: "אפשרות 2" });
    await color.getByLabel("שם האפשרות").fill("צבע");
    // Saved although it was never added to the list.
    await color.getByLabel("ערכים חדשים").fill("אדום, כחול");
    await expect(page.getByText("יהיו 4 וריאנטים")).toBeVisible();
    await page.getByRole("button", { name: "שמירת האפשרויות" }).click();
    await expect(page.getByRole("status")).toContainText("האפשרויות נשמרו");
    await expect(page.getByRole("rowheader")).toHaveText([
      "S / אדום",
      "S / כחול",
      "M / אדום",
      "M / כחול",
    ]);
  });

  await test.step("one image is given to every red Variant", async () => {
    await page.getByRole("link", { name: "הוספת תמונה: S / אדום" }).click();
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: 50, height: 50 } });
    await page
      .getByLabel("תמונה (לא חובה)")
      .setInputFiles({ name: "red.png", mimeType: "image/png", buffer: png });
    await expect(page.getByRole("img", { name: "תמונת המוצר" })).toBeVisible();
    await page.getByLabel("לכל הווריאנטים עם צבע: אדום").check();
    await page.getByRole("button", { name: "שמירת התמונה" }).click();
    await expect(page.getByRole("status")).toContainText("התמונה נשמרה");
    await expect(page.getByRole("link", { name: /^החלפת תמונה/ })).toHaveCount(2);
  });

  await test.step("a wrong price is explained, and the Variants are saved", async () => {
    const price = page.getByLabel("מחיר: M / כחול", { exact: true });
    await price.fill("12,0");
    await page.getByLabel("כמות: S / אדום").fill("0");
    await page.getByRole("button", { name: "שמירת הווריאנטים" }).click();
    await expect(price).toHaveAccessibleDescription(/49\.90/);
    await expect(page.getByLabel("כמות: S / אדום")).toHaveValue("0");
    await price.fill("120");
    await page.getByRole("button", { name: "שמירת הווריאנטים" }).click();
    await expect(page.getByRole("status")).toContainText("עודכן");
    await expect(page.getByRole("row", { name: /בגד ים/ })).toContainText("אזלו 1 מתוך 4");
  });

  await test.step("a Customer finds it by Category and chooses a Variant", async () => {
    await page.goto("/products");
    await page.getByRole("link", { name: "בגדי ים" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("בגדי ים");
    await expect(page.getByRole("listitem").filter({ hasText: "החל מ" })).toContainText("100.00");
    await page.getByRole("link", { name: "בגד ים", exact: true }).click();

    // S in red is Out of Stock, so the first one that can be bought is chosen.
    await expect(page.getByLabel("כחול")).toBeChecked();
    await expect(page.getByText("אזל מהמלאי", { exact: true })).toHaveCount(0);
    await page.getByLabel("M", { exact: true }).check();
    await expect(page.getByText("120.00")).toBeVisible();
    await page.getByLabel("אדום").check();
    await expect(page.getByText("100.00")).toBeVisible();
    await page.getByLabel(/^S/).check();
    await expect(page.getByText("אזל מהמלאי", { exact: true })).toBeVisible();
  });

  await test.step("the Category is deleted and the Product stays", async () => {
    await page.goto("/admin/categories");
    await page.getByRole("link", { name: "מחיקה: בגדי ים" }).click();
    await page.getByRole("button", { name: "מחיקת הקטגוריה" }).click();
    await expect(page.getByRole("status")).toContainText("הקטגוריה נמחקה");
    await page.goto("/products");
    await expect(page.getByRole("link", { name: "בגד ים", exact: true })).toBeVisible();
  });
});
