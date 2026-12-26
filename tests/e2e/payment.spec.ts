import { expect, test } from "@playwright/test";
import postgres from "postgres";
import { ADMIN_EMAIL, ADMIN_PASSWORD, E2E_DATABASE_URL, PAYING_STORE_URL } from "./config";

test.use({
  baseURL: PAYING_STORE_URL,
  // Chrome doesn't let a page on the internet, such as the hosted page, lead back to localhost.
  launchOptions: { args: ["--disable-features=LocalNetworkAccessChecks"] },
});

test("a Customer pays on Tranzila's page, and only a verified payment makes the Order Paid", async ({
  page,
  browser,
}) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await expect(page.getByRole("link", { name: "הוספת מוצר" })).toBeVisible();
  await page.goto("/admin/products/new");
  await page.getByLabel("שם המוצר").fill("מנורה");
  await page.getByLabel("מחיר בשקלים").fill("120");
  await page.getByRole("button", { name: "שמירת המוצר" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await page.goto("/admin/shipping/new");
  await page.getByLabel("שם").fill("איסוף מהסטודיו");
  await page.getByLabel("מחיר בשקלים").fill("0");
  await page.getByLabel("איסוף עצמי").check();
  await page.getByRole("button", { name: "שמירת שיטת המשלוח" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  const context = await browser.newContext({ baseURL: PAYING_STORE_URL });
  const customer = await context.newPage();
  // Stands in for the hosted page, with a link for each way that it sends the Customer back.
  let sent = new URLSearchParams();
  await context.route("https://directng.tranzila.com/**", async (route) => {
    sent = new URLSearchParams(route.request().postData() ?? "");
    const back = (name: string, label: string) =>
      `<form method="post" action="${sent.get(name)}"><button>${label}</button></form>`;
    await route.fulfill({
      contentType: "text/html; charset=utf-8",
      body: back("success_url_address", "pay") + back("fail_url_address", "decline"),
    });
  });
  const hosted = customer.frameLocator('iframe[title="תשלום מאובטח בכרטיס אשראי"]');
  const notify = (index: number) =>
    context.request.post("/api/payments/tranzila/notify", {
      form: { Response: "000", index, pdesc: sent.get("pdesc")!, sum: "120.00", ccno: "4242" },
    });

  await test.step("the hosted page gets the Order's amount", async () => {
    await customer.goto("/products/מנורה");
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(customer.getByRole("status")).toContainText("הכמות בעגלה: 1");
    await customer.goto("/checkout");
    await customer.getByRole("radio", { name: "איסוף מהסטודיו" }).check();
    await customer.getByLabel("שם מלא").fill("נועה בר");
    await customer.getByLabel("טלפון").fill("050-1234567");
    await customer.getByLabel("מייל").fill("customer@example.com");
    await customer.getByRole("button", { name: "המשך לסיכום" }).click();
    await expect(hosted.getByRole("button", { name: "pay" })).toBeVisible();
    expect(Object.fromEntries(sent)).toMatchObject({
      sum: "120.00",
      currency: "1",
      thtk: "fake-lock",
      notify_url_address: `${PAYING_STORE_URL}/api/payments/tranzila/notify`,
    });
  });

  await test.step("when there isn't enough left, the Customer goes to the Cart and not to pay", async () => {
    const sql = postgres(E2E_DATABASE_URL, { max: 1 });
    const setStock = (stock: number | null) =>
      sql`update variants set stock = ${stock} from products
        where products.id = product_id and products.name = 'מנורה'`;
    await setStock(0);
    await customer.goto("/checkout/payment");
    await expect(customer).toHaveURL(/\/cart$/);
    await setStock(null);
    await sql.end();
    await customer.goto("/checkout/payment");
    await expect(hosted.getByRole("button", { name: "pay" })).toBeVisible();
  });

  await test.step("a declined card leads back to try again", async () => {
    await hosted.getByRole("button", { name: "decline" }).click();
    await expect(customer).toHaveURL(/\/checkout\/payment\?failed=1$/);
    await expect(customer.getByText("התשלום לא עבר.")).toBeVisible();
    await expect(hosted.getByRole("button", { name: "pay" })).toBeVisible();
  });

  await test.step("coming back from the hosted page, or a made-up notification, pays for nothing", async () => {
    await hosted.getByRole("button", { name: "pay" }).click();
    await expect(customer).toHaveURL(/\/checkout\/complete$/);
    await expect(customer.getByText("אין צורך לשלם שוב")).toBeVisible();
    expect((await notify(777)).status()).toBe(500);
    await page.goto("/admin/orders");
    await page.getByRole("row").filter({ hasText: "נועה בר" }).getByRole("link").click();
    await expect(page.getByText("ואין לשלוח אותה")).toBeVisible();
    await expect(page.getByText("שלא הצלחנו לאמת")).toBeVisible();
  });

  await test.step("the verified notification makes it Paid, and empties the Cart", async () => {
    const answer = await notify(555);
    expect(await answer.text()).toBe("OK");
    await expect(customer.getByRole("heading", { name: "תודה, ההזמנה התקבלה" })).toBeVisible();
    await expect(customer.getByRole("link", { name: "עגלת קניות", exact: true })).toBeVisible();
    await customer.reload();
    await expect(customer.getByRole("heading", { name: "תודה, ההזמנה התקבלה" })).toBeVisible();
    await customer.goto("/checkout/payment");
    await expect(customer).toHaveURL(/\/checkout\/complete$/);
    await page.reload();
    await expect(page.getByText("כרטיס שמסתיים ב-4242")).toBeVisible();
    await expect(page.getByRole("link", { name: "סימון שנמסרה או נשלחה" })).toBeVisible();
  });

  await test.step("a later Cart isn't emptied by opening the confirmation again", async () => {
    await customer.goto("/products/מנורה");
    await customer.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(customer.getByRole("status")).toContainText("הכמות בעגלה: 1");
    await customer.goto("/checkout/complete");
    await expect(customer.getByRole("heading", { name: "תודה, ההזמנה התקבלה" })).toBeVisible();
    await customer.waitForLoadState("networkidle");
    await customer.reload();
    await expect(customer.getByRole("link", { name: "עגלת קניות (1)" })).toBeVisible();
  });
});
