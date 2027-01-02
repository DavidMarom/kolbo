import { expect, test } from "@playwright/test";
import postgres from "postgres";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  E2E_DATABASE_URL,
  PAYING_STORE_URL,
  VERCEL_STORE_URL,
} from "./config";

test.use({ baseURL: VERCEL_STORE_URL });

// The other tests share the database.
test.afterAll(async () => {
  const sql = postgres(E2E_DATABASE_URL, { max: 1 });
  await sql`delete from github_connection`;
  await sql.end();
});

test("the Merchant connects GitHub and updates the Store from the Admin Panel", async ({ page }) => {
  const token = page.getByLabel("המפתח מ-GitHub");
  const update = page.getByRole("button", { name: "עדכון לגרסה 99.0.0" });

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();

  await test.step("the first screen leads to the new version", async () => {
    await page.getByRole("link", { name: "מה חדש ואיך מעדכנים" }).click();
    await expect(page.getByRole("heading", { name: "מה חדש בגרסה 99.0.0" })).toBeVisible();
    await expect(page.getByText("עגלה מהירה יותר")).toBeVisible();
    await expect(update).toBeHidden();
  });

  await test.step("a wrong token is explained", async () => {
    await token.fill("github_pat_wrong");
    await page.getByRole("button", { name: "חיבור ל-GitHub" }).click();
    await expect(token).toHaveAccessibleDescription(/GitHub לא מקבל את המפתח/);
  });

  await test.step("the right one is saved, and isn't in the page", async () => {
    await token.fill("github_pat_good");
    await page.getByRole("button", { name: "חיבור ל-GitHub" }).click();
    await expect(page.getByRole("status")).toContainText("החנות מחוברת ל-GitHub");
    await expect(update).toBeVisible();
    expect(await page.content()).not.toContain("github_pat_good");
  });

  await test.step("the update is sent, and the page waits until it's live", async () => {
    await update.click();
    await expect(page.getByRole("status")).toContainText("גרסה 99.0.0 בדרך");
    await expect(update).toBeHidden();
    const live = { json: { version: "99.0.0" } };
    await page.route("**/admin/update/version", (route) => route.fulfill(live));
    await expect(page.getByText("העדכון הסתיים")).toBeVisible({ timeout: 10_000 });
  });

  await test.step("the Merchant can disconnect", async () => {
    await page.getByRole("link", { name: "ניתוק" }).click();
    await page.getByRole("button", { name: "ניתוק" }).click();
    await expect(token).toBeVisible();
  });
});

test("the version isn't shown to someone who isn't signed in", async ({ request }) => {
  const url = `${PAYING_STORE_URL}/admin/update/version`;
  const response = await request.get(url, { maxRedirects: 0 });
  expect(response.status()).toBe(307);
});
