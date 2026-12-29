import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { E2E_DATABASE_URL, SETUP_STORE_URL, STORE_URL } from "./config";
import { emptyStore } from "./empty-store";

test.use({ baseURL: SETUP_STORE_URL });
test.beforeEach(emptyStore);
test.afterAll(emptyStore);

/** The code that the screen writes to the server's log. */
async function readCode() {
  const client = postgres(E2E_DATABASE_URL, { max: 1 });
  try {
    const [row] = await client`select code from setup_code`;
    return row!.code as string;
  } finally {
    await client.end();
  }
}

test("the first visit to the Admin Panel sets the email and password", async ({ page }) => {
  const save = page.getByRole("button", { name: "שמירה וכניסה" });
  const password = page.getByLabel("סיסמה", { exact: true });
  await page.goto("/admin");
  await expect(page).toHaveURL("/admin/setup");

  await test.step("a wrong code is explained, and the address isn't lost", async () => {
    await page.getByLabel("קוד הגדרה").fill("ABCD-EFGH-JKLM-NPQR");
    await page.getByLabel("כתובת מייל").fill("dana@example.com");
    await password.fill("a-password-of-mine");
    await page.getByLabel("הסיסמה שוב").fill("a-password-of-mine");
    await save.click();
    await expect(page.getByLabel("קוד הגדרה")).toHaveAccessibleDescription(/הקוד לא נכון/);
    await expect(page.getByLabel("כתובת מייל")).toHaveValue("dana@example.com");
  });

  await page.getByLabel("קוד הגדרה").fill(await readCode());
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
    await expect(page.getByRole("heading", { name: "מוצרים" })).toBeVisible();
  });
});

test("with ADMIN_EMAIL and ADMIN_PASSWORD there is no setup screen", async ({ page }) => {
  await page.goto(`${STORE_URL}/admin/setup`);
  await expect(page).toHaveURL(`${STORE_URL}/admin/sign-in`);
});
