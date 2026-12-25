import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, MAIL_PORT, STORE_URL } from "./config";

type Email = { to: string[]; raw: string };

async function readEmails(): Promise<Email[]> {
  return (await fetch(`http://127.0.0.1:${MAIL_PORT}`)).json();
}

/** The sign-in link of the only email the Merchant got: the one sent on first boot. */
async function firstBootLink() {
  await expect.poll(async () => (await readEmails()).length).toBe(1);
  const [email] = await readEmails();
  expect(email!.to).toEqual([ADMIN_EMAIL]);
  // Undo quoted-printable: soft line breaks, then "=3D".
  const text = email!.raw.replace(/=\r?\n/g, "").replaceAll("=3D", "=");
  const link = /http\S+\/admin\/sign-in\/confirm\?token=[\w-]+/.exec(text)?.[0];
  expect(link).toMatch(new RegExp(`^${STORE_URL}/`));
  return link!;
}

test("a Merchant signs in by email, adds a Product, and it appears in the storefront", async ({
  page,
  browser,
}) => {
  await test.step("the Admin Panel is closed to anyone who isn't signed in", async () => {
    await page.goto("/admin/products/new");
    await expect(page).toHaveURL("/admin/sign-in");
  });

  const link = await firstBootLink();
  await test.step("the emailed link signs in", async () => {
    await page.goto(link);
    await page.getByRole("button", { name: "כניסה" }).click();
    await expect(page.getByRole("heading", { name: "מוצרים" })).toBeVisible();
    await expect(page.getByText("עדיין אין מוצרים בחנות.")).toBeVisible();
  });

  await test.step("the link works only once", async () => {
    const other = await browser.newPage({ baseURL: STORE_URL });
    await other.goto(link);
    await other.getByRole("button", { name: "כניסה" }).click();
    await expect(other.getByText("הקישור כבר נוצל או שפג תוקפו")).toBeVisible();
    await other.close();
  });

  await test.step("a mistake is explained and nothing typed is lost", async () => {
    await page.getByRole("link", { name: "הוספת מוצר" }).click();
    await page.getByLabel("שם המוצר").fill("חולצה כחולה");
    await page.getByLabel("תיאור").fill("חולצת כותנה.\nכביסה ב-30 מעלות.");
    await page.getByLabel("מחיר בשקלים").fill("49,90");
    await page.getByLabel("מחיר לפני הנחה").fill("69.90");
    await page.getByLabel("אזל מהמלאי").check();
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByLabel("מחיר בשקלים")).toHaveAccessibleDescription(/49\.90/);
    await expect(page.getByLabel("שם המוצר")).toHaveValue("חולצה כחולה");
    await expect(page.getByLabel("אזל מהמלאי")).toBeChecked();
  });

  await test.step("the Product is saved", async () => {
    await page.getByLabel("אזל מהמלאי").uncheck();
    await page.getByLabel("מחיר בשקלים").fill("49.90");
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(page.getByRole("status")).toContainText("נוסף ומופיע בחנות");
  });

  await test.step("a Customer sees the Product in the storefront", async () => {
    const customer = await browser.newPage({ baseURL: STORE_URL });
    await customer.goto("/");
    await customer.getByRole("link", { name: "לכל המוצרים" }).click();
    await expect(customer.getByRole("heading", { name: "מוצרים" })).toBeVisible();
    await customer.getByRole("link", { name: "חולצה כחולה" }).click();
    await expect(customer).toHaveURL(`/products/${encodeURIComponent("חולצה-כחולה")}`);
    await expect(customer.getByRole("heading", { name: "חולצה כחולה" })).toBeVisible();
    await expect(customer.getByText("49.90")).toBeVisible();
    await expect(customer.locator("del")).toContainText("69.90");
    await expect(customer.getByText("כביסה ב-30 מעלות.")).toBeVisible();
    await expect(customer.locator("html")).toHaveAttribute("dir", "rtl");
    await customer.close();
  });

  await test.step("signing out closes the Admin Panel", async () => {
    await page.getByRole("button", { name: "יציאה" }).click();
    await expect(page).toHaveURL("/admin/sign-in");
    await page.goto("/admin/products");
    await expect(page).toHaveURL("/admin/sign-in");
  });
});
