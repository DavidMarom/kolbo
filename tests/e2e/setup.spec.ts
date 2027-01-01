import { expect, test } from "@playwright/test";
import { SETUP_STORE_URL, STORE_URL } from "./config";
import { emptyStore } from "./empty-store";

test.use({ baseURL: SETUP_STORE_URL });
test.beforeEach(emptyStore);
test.afterAll(emptyStore);

test("the first visit to the Admin Panel sets the email and password", async ({ page }) => {
  const save = page.getByRole("button", { name: "שמירה וכניסה" });
  const password = page.getByLabel("סיסמה", { exact: true });
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/setup");

  await test.step("a mistake is explained, and the address isn't lost", async () => {
    await page.getByLabel("כתובת מייל").fill("dana@example.com");
    await password.fill("a-password-of-mine");
    await page.getByLabel("הסיסמה שוב").fill("another-password");
    await save.click();
    await expect(page.getByLabel("הסיסמה שוב")).toHaveAccessibleDescription(/לא זהות/);
    await expect(page.getByLabel("כתובת מייל")).toHaveValue("dana@example.com");
  });

  await password.fill("a-password-of-mine");
  await page.getByLabel("הסיסמה שוב").fill("a-password-of-mine");
  await save.click();
  await expect(page.getByRole("heading", { name: "מוצרים" })).toBeVisible();

  await test.step("from then on there is only the sign-in page", async () => {
    await page.getByRole("button", { name: "יציאה" }).click();
    await page.goto("/admin/setup");
    await expect(page).toHaveURL("/admin/sign-in");
    await page.getByLabel("כתובת מייל").fill("dana@example.com");
    await page.getByLabel("סיסמה").fill("a-password-of-mine");
    await page.getByRole("button", { name: "כניסה" }).click();
    await expect(page.getByRole("heading", { name: "מה קורה היום" })).toBeVisible();
  });
});

test("with ADMIN_EMAIL and ADMIN_PASSWORD there is no setup screen", async ({ page }) => {
  await page.goto(`${STORE_URL}/admin/setup`);
  await expect(page).toHaveURL(`${STORE_URL}/admin/sign-in`);
});
