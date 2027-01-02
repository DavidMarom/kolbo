import { expect, test, type Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";
import { emptyStore } from "./empty-store";

test.beforeEach(emptyStore);
test.afterAll(emptyStore);

async function signIn(page: Page, email: string, password: string) {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(email);
  await page.getByLabel("סיסמה").fill(password);
  await page.getByRole("button", { name: "כניסה" }).click();
}

test("a Merchant adds another one, changes their own password and deletes", async ({
  page,
  browser,
}) => {
  const today = { name: "מה קורה היום" };
  await signIn(page, ADMIN_EMAIL, ADMIN_PASSWORD);
  await expect(page.getByRole("heading", today)).toBeVisible();
  await page.getByRole("link", { name: "מנהלים" }).click();
  await expect(page.getByRole("row", { name: ADMIN_EMAIL })).toContainText("זה החשבון שלך");

  await test.step("a mistake is explained, and the address isn't lost", async () => {
    await page.getByRole("link", { name: "הוספת מנהל" }).click();
    await page.getByLabel("כתובת מייל").fill("noa@example.com");
    await page.getByLabel("סיסמה", { exact: true }).fill("short");
    await page.getByRole("button", { name: "הוספת המנהל" }).click();
    await expect(page.getByLabel("סיסמה", { exact: true })).toHaveAccessibleDescription(/12 תווים/);
    await expect(page.getByLabel("כתובת מייל")).toHaveValue("noa@example.com");
  });

  await page.getByLabel("סיסמה", { exact: true }).fill("a-password-for-noa");
  await page.getByLabel("הסיסמה שוב").fill("a-password-for-noa");
  await page.getByRole("button", { name: "הוספת המנהל" }).click();
  await expect(page.getByRole("status")).toContainText("noa@example.com");

  const noa = await (await browser.newContext()).newPage();
  await signIn(noa, "noa@example.com", "a-password-for-noa");
  await expect(noa.getByRole("heading", today)).toBeVisible();
  await noa.goto("/admin/merchants");
  await expect(noa.getByRole("row", { name: ADMIN_EMAIL })).toContainText("מוגדר בשרת");

  await test.step("the changed password takes the place of ADMIN_PASSWORD", async () => {
    const save = page.getByRole("button", { name: "החלפת הסיסמה" });
    await expect(save).toBeDisabled();
    const fill = async (current: string) => {
      await page.getByLabel("הסיסמה הנוכחית").fill(current);
      await page.getByLabel("סיסמה חדשה", { exact: true }).fill("my-very-own-password");
      await page.getByLabel("הסיסמה החדשה שוב").fill("my-very-own-password");
      await save.click();
    };
    await fill("not-my-password");
    await expect(page.getByLabel("הסיסמה הנוכחית")).toHaveAccessibleDescription(/לא נכונה/);
    await fill(ADMIN_PASSWORD);
    await expect(page.getByRole("status")).toContainText("הסיסמה הוחלפה");
    await expect(page.getByLabel("הסיסמה הנוכחית")).toHaveValue("");
    await expect(save).toBeDisabled();

    const elsewhere = await (await browser.newContext()).newPage();
    await signIn(elsewhere, ADMIN_EMAIL, ADMIN_PASSWORD);
    await expect(elsewhere.getByText("כתובת המייל או הסיסמה לא נכונות.")).toBeVisible();
    await signIn(elsewhere, ADMIN_EMAIL, "my-very-own-password");
    await expect(elsewhere.getByRole("heading", today)).toBeVisible();
  });

  await test.step("a deleted Merchant is out at once", async () => {
    await page.getByRole("link", { name: "מחיקה: noa@example.com" }).click();
    await page.getByRole("button", { name: "מחיקת המנהל" }).click();
    await expect(page.getByRole("status")).toContainText("המנהל נמחק");
    await expect(page.getByRole("row", { name: "noa@example.com" })).toHaveCount(0);
    await noa.reload();
    await expect(noa).toHaveURL("/admin/sign-in");
  });
});
