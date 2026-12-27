import { readFile } from "node:fs/promises";
import { expect, test, type Page } from "@playwright/test";
import postgres from "postgres";
import { ADMIN_EMAIL, ADMIN_PASSWORD, E2E_DATABASE_URL } from "./config";

/** Turns the Store into a new one. The other tests expect that too. */
async function emptyStore() {
  const client = postgres(E2E_DATABASE_URL, { max: 1, onnotice: () => {} });
  try {
    const tables = await client`select tablename from pg_tables where schemaname = 'public'`;
    const names = tables.map(({ tablename }) => tablename as string);
    await client`truncate ${client(names)} restart identity cascade`;
  } finally {
    await client.end();
  }
}

test.beforeEach(emptyStore);
test.afterAll(emptyStore);

async function signIn(page: Page) {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("heading", { name: "מוצרים" })).toBeVisible();
}

test("a Merchant moves the Store to another server with a Backup", async ({ page }) => {
  const upload = page.getByRole("button", { name: "ייבוא הגיבוי" });
  await signIn(page);
  await page.getByRole("link", { name: "הוספת מוצר" }).click();
  await page.getByLabel("שם המוצר").fill("אגרטל קרמיקה");
  await page.getByLabel("מחיר בשקלים").fill("120");
  await page.getByRole("button", { name: "שמירת המוצר" }).click();
  await expect(page.getByRole("status")).toContainText("נוסף");

  await page.getByRole("link", { name: "גיבוי" }).click();
  await expect(page.getByText("בחנות הזו כבר יש מוצרים")).toBeVisible();
  await expect(upload).toBeHidden();
  const downloading = page.waitForEvent("download");
  await page.getByRole("link", { name: "הורדת גיבוי" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toMatch(/^store-backup-\d{4}-\d\d-\d\d\.kolbo$/);
  const file = {
    name: download.suggestedFilename(),
    mimeType: "application/octet-stream",
    buffer: await readFile(await download.path()),
  };

  await emptyStore();
  await signIn(page);
  await page.getByRole("link", { name: "גיבוי" }).click();

  await test.step("a wrong file is explained", async () => {
    await upload.click();
    await expect(page.getByText("צריך לבחור קובץ גיבוי.")).toBeVisible();
    await page
      .getByLabel("קובץ גיבוי")
      .setInputFiles({ ...file, buffer: Buffer.from("something else") });
    await upload.click();
    await expect(page.getByText("זה לא קובץ גיבוי של כלבו.")).toBeVisible();
  });

  await page.getByLabel("קובץ גיבוי").setInputFiles(file);
  await upload.click();
  await expect(page.getByText("הגיבוי יובא")).toBeVisible();
  await page.goto("/products");
  await expect(page.getByRole("link", { name: "אגרטל קרמיקה" })).toBeVisible();
});

test("a Backup is closed to anyone who isn't signed in", async ({ page }) => {
  await page.goto("/admin/backup/download");
  await expect(page).toHaveURL("/admin/sign-in");
});
