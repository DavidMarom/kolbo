import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD, STORE_URL } from "./config";

test("a Merchant sets colors, sizes and stock in the Product form, and they limit the Customer", async ({
  page,
  browser,
}) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הוספת מוצר" }).click();

  const colors = page.getByRole("group", { name: "צבע", exact: true });
  const sizes = page.getByRole("group", { name: "מידה", exact: true });
  const save = page.getByRole("button", { name: "שמירת המוצר" });
  const stock = (name: string) => page.getByLabel(`כמות: ${name}`, { exact: true });

  await test.step("a new Product starts with no color, no size and one stock", async () => {
    await expect(colors.getByRole("button", { name: "בלי צבע" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(sizes.getByRole("button", { name: "בלי מידה" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(page.getByLabel("כמות במלאי")).toBeVisible();
  });

  await test.step("each combination gets a stock, and a mistake loses nothing", async () => {
    await page.getByLabel("שם המוצר").fill("סווטשירט");
    await page.getByLabel("מחיר בשקלים").fill("120");
    await colors.getByRole("button", { name: "שחור" }).click();
    await colors.getByLabel("צבע אחר").fill("טורקיז");
    // Chosen in another order than the usual one.
    await sizes.getByRole("button", { name: "M", exact: true }).click();
    await sizes.getByRole("button", { name: "S", exact: true }).click();
    await expect(page.getByRole("rowheader")).toHaveText([
      "שחור / S",
      "שחור / M",
      "טורקיז / S",
      "טורקיז / M",
    ]);
    await page.getByLabel("כמות לכל השילובים").fill("4");
    await page.getByRole("button", { name: "מילוי בכל השורות" }).click();
    await stock("שחור / S").fill("0");
    await stock("שחור / M").fill("2.5");
    await save.click();
    await expect(stock("שחור / M")).toHaveAccessibleDescription(/מספר שלם/);
    await expect(stock("טורקיז / S")).toHaveValue("4");
    await stock("שחור / M").fill("2");
    await save.click();
    await expect(page.getByRole("status")).toContainText("נוסף ומופיע בחנות");
    await expect(page.getByRole("row", { name: /סווטשירט/ })).toContainText("אזלו 1 מתוך 4");
  });

  await test.step("a Customer can't order more than there is", async () => {
    const customer = await browser.newPage({ baseURL: STORE_URL });
    await customer.goto(`/products/${encodeURIComponent("סווטשירט")}`);
    await expect(customer.getByLabel("M", { exact: true })).toBeChecked();
    await customer.getByRole("button", { name: "הגדלת הכמות" }).click();
    await expect(customer.getByText("נשארו 2 במלאי")).toBeVisible();
    const quantity = customer.getByLabel("כמות", { exact: true });
    await quantity.fill("9");
    await quantity.blur();
    await expect(quantity).toHaveValue("2");
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(customer.getByRole("status")).toContainText("הכמות בעגלה: 2");
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(customer.getByRole("status")).toContainText("במלאי יש רק 2");
    await customer.close();
  });

  await test.step("the choices can be changed later", async () => {
    await page.getByRole("link", { name: "עריכה: סווטשירט" }).click();
    await expect(stock("שחור / M")).toHaveValue("2");
    await sizes.getByRole("button", { name: "L", exact: true }).click();
    await stock("שחור / L").fill("6");
    await stock("טורקיז / L").fill("7");
    await sizes.getByRole("button", { name: "S", exact: true }).click();
    await expect(page.getByText("הוסרו: S.")).toBeVisible();
    await save.click();
    await expect(page.getByRole("status")).toContainText("עודכן");
    await expect(page.getByRole("row", { name: /סווטשירט/ })).toContainText("19 במלאי");
  });

  await test.step("and removed", async () => {
    await page.getByRole("link", { name: "עריכה: סווטשירט" }).click();
    await colors.getByRole("button", { name: "בלי צבע" }).click();
    await sizes.getByRole("button", { name: "בלי מידה" }).click();
    await page.getByLabel("כמות במלאי").fill("5");
    await save.click();
    await expect(page.getByRole("row", { name: /סווטשירט/ })).toContainText("5 במלאי");
    await expect(page.getByRole("row", { name: /סווטשירט/ })).toContainText("120.00");
  });
});
