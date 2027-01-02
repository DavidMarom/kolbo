import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";
import { pickImage } from "./pick-image";

test("a Merchant sets the Store's name and logo, and removes them", async ({ page }) => {
  const header = page.getByRole("banner");
  const footer = page.getByRole("contentinfo");
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });
  const saved = page.getByRole("status");
  const editLogo = page.getByRole("button", { name: "עריכת הלוגו" });

  await test.step("without a name, the storefront says כלבו", async () => {
    await page.goto("/");
    await expect(header.getByRole("link", { name: "כלבו" })).toBeVisible();
    await expect(page).toHaveTitle("כלבו");
  });

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הגדרות" }).click();

  await test.step("the name shows all over the storefront", async () => {
    await page.getByLabel("שם החנות").fill("א".repeat(61));
    await save.click();
    await expect(page.getByText("עד 60 תווים")).toBeVisible();
    await page.getByLabel("שם החנות").fill("הבית של דנה");
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await page.getByRole("link", { name: "מעבר לחנות" }).click();
    await expect(header.getByRole("link", { name: "הבית של דנה" })).toHaveText("הבית של דנה");
    await expect(footer).toHaveText("הבית של דנה");
    await expect(page).toHaveTitle("מוצרים | הבית של דנה");
    await page.goto("/");
    await expect(page).toHaveTitle("הבית של דנה");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("הבית של דנה");
  });

  await test.step("the logo takes the place of the name in the header", async () => {
    const png = await page.screenshot({ clip: { x: 0, y: 0, width: 600, height: 100 } });
    await page.goto("/admin/settings");
    const dialog = page.getByRole("dialog", { name: "הלוגו של החנות" });
    await page.getByRole("button", { name: "הוספת לוגו" }).click();
    await expect(dialog.getByRole("button", { name: "הסרת התמונה" })).toHaveCount(0);
    await pickImage(page, {
      name: "logo.png",
      mimeType: "image/png",
      buffer: Buffer.from("not an image"),
    });
    await expect(dialog.getByRole("alert")).toContainText("לא הצלחנו לקרוא את הקובץ");
    await pickImage(page, { name: "logo.png", mimeType: "image/png", buffer: png });
    await expect(dialog).toBeHidden();
    await expect(editLogo.locator("img")).toHaveAttribute("src", /^blob:/);
    await expect(page.getByText("אחרי השמירה")).toBeVisible();
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await expect(page.getByLabel("שם החנות")).toHaveValue("הבית של דנה");
    await expect(editLogo.locator("img")).toHaveAttribute("src", /^\/images\//);
    await expect(page.getByText("אחרי השמירה")).toBeHidden();

    // The pencil shows on hover, and closing the dialog changes nothing.
    const pencil = editLogo.locator("span");
    await page.mouse.move(0, 0); // The click on save can leave the mouse over the logo.
    await expect(pencil).toHaveCSS("opacity", "0");
    await editLogo.hover();
    await expect(pencil).toHaveCSS("opacity", "1");
    await editLogo.click();
    await expect(dialog.getByRole("img", { name: "הלוגו" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    await expect(editLogo).toBeFocused();
    await expect(editLogo.locator("img")).toHaveAttribute("src", /^\/images\//);

    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/");
    const logo = header.getByRole("img", { name: "הבית של דנה" });
    await expect
      .poll(() => logo.evaluate((img: HTMLImageElement) => img.naturalWidth))
      .toBe(600);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await expect(footer).toHaveText("הבית של דנה");
  });

  await test.step("both can be removed", async () => {
    await page.goto("/admin/settings");
    await page.getByLabel("שם החנות").fill("");
    await editLogo.click();
    await page.getByRole("button", { name: "הסרת התמונה" }).click();
    await expect(page.getByRole("button", { name: "הוספת לוגו" })).toBeVisible();
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await page.goto("/");
    await expect(header.getByRole("link", { name: "כלבו" })).toHaveText("כלבו");
  });
});

test("a Merchant sets the terms of use and the customer service details", async ({ page }) => {
  const footer = page.getByRole("contentinfo");
  const phone = page.getByLabel("טלפון של שירות הלקוחות");
  const email = page.getByLabel("מייל של שירות הלקוחות");
  const terms = page.getByLabel("תנאי שימוש");
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });
  const saved = page.getByRole("status");

  await test.step("without them, there is no page and no link", async () => {
    expect((await page.goto("/terms"))?.status()).toBe(404);
    await page.goto("/");
    await expect(footer).toBeVisible();
    await expect(footer.getByRole("link")).toHaveCount(0);
  });

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הגדרות" }).click();

  await test.step("a mistake keeps what was typed", async () => {
    await phone.fill("03-1234567");
    await email.fill("help@");
    await terms.fill("כללי\n\nהחנות שולחת לכל הארץ.");
    await save.click();
    await expect(page.getByText("צריך למלא כתובת מייל")).toBeVisible();
    await expect(phone).toHaveValue("03-1234567");
    await expect(terms).toHaveValue("כללי\n\nהחנות שולחת לכל הארץ.");
    await email.fill("help@example.com");
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await expect(terms).toHaveValue("כללי\n\nהחנות שולחת לכל הארץ.");
  });

  await test.step("they show in the footer, which leads to the terms", async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    await page.goto("/");
    await expect(footer.getByRole("link", { name: "03-1234567" })).toHaveAttribute(
      "href",
      "tel:031234567",
    );
    await expect(footer.getByRole("link", { name: "help@example.com" })).toHaveAttribute(
      "href",
      "mailto:help@example.com",
    );
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
    await footer.getByRole("link", { name: "תנאי שימוש" }).click();
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("תנאי שימוש");
    await expect(page.getByText("החנות שולחת לכל הארץ.")).toBeVisible();
    await expect(page).toHaveTitle("תנאי שימוש | כלבו");
  });

  await test.step("they can be removed", async () => {
    await page.goto("/admin/settings");
    await phone.fill("");
    await email.fill("");
    await terms.fill("");
    await save.click();
    await expect(saved).toContainText("נשמרו");
    expect((await page.goto("/terms"))?.status()).toBe(404);
  });
});

test("a Merchant turns the Entry Pop-up on and off", async ({ page, context }) => {
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });
  const saved = page.getByRole("status");
  const enabled = page.getByLabel("להציג את הפופ-אפ בחנות");
  const title = page.getByLabel("כותרת", { exact: true });
  const text = page.getByLabel("טקסט", { exact: true });

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הגדרות" }).click();

  await test.step("it can't be on with nothing to say", async () => {
    await enabled.check();
    await save.click();
    await expect(page.getByText("צריך למלא כותרת או טקסט")).toBeVisible();
    await expect(enabled).toBeChecked();
    await title.fill("מבצע חורף");
    await text.fill("משלוח חינם\nעד יום שישי");
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await expect(enabled).toBeChecked();
  });

  await test.step("a Customer sees it once in each visit, in every Theme", async () => {
    for (const name of ["צבעוני", "קטלוג", "שקט"]) {
      await page.getByRole("radio", { name }).check();
      await save.click();
      await expect(page.getByRole("radio", { name })).toBeChecked();
      await expect(saved).toContainText("נשמרו");
      const visit = await context.newPage();
      await visit.setViewportSize({ width: 360, height: 740 });
      const popup = visit.getByRole("dialog", { name: "מבצע חורף" });
      await visit.goto("/products");
      await expect(popup).toBeVisible();
      await expect(popup).toContainText("משלוח חינם");
      await expect(popup).toBeFocused();
      await visit.keyboard.press("Tab");
      await expect(popup.getByRole("button", { name: "סגירה" })).toBeFocused();
      expect(await visit.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      await popup.getByRole("button", { name: "המשך לחנות" }).click();
      await expect(popup).toBeHidden();
      await visit.getByRole("banner").getByRole("link").first().click();
      await expect(visit).toHaveURL("/");
      await visit.reload({ waitUntil: "networkidle" });
      await expect(popup).toBeHidden();
      await visit.close();
    }
  });

  await test.step("it closes from the keyboard and by a click outside it", async () => {
    for (const close of ["keyboard", "outside"]) {
      const visit = await context.newPage();
      await visit.goto("/");
      const popup = visit.getByRole("dialog");
      await expect(popup).toBeVisible();
      if (close === "keyboard") await visit.keyboard.press("Escape");
      else await visit.mouse.click(5, 5);
      await expect(popup).toBeHidden();
      await visit.close();
    }
  });

  await test.step("it waits until the Customer leaves the checkout", async () => {
    await page.goto("/admin/products/new");
    await page.getByLabel("שם המוצר").fill("צעיף");
    await page.getByLabel("מחיר בשקלים").fill("50");
    await page.getByRole("button", { name: "שמירת המוצר" }).click();
    await expect(saved).toBeVisible();
    const first = await context.newPage();
    await first.goto("/products/צעיף");
    await first.getByRole("dialog").getByRole("button", { name: "המשך לחנות" }).click();
    await first.getByRole("button", { name: "הוספה לעגלה" }).click();
    await expect(first.getByRole("link", { name: "מעבר לעגלה" })).toBeVisible();
    await first.close();

    const visit = await context.newPage();
    await visit.goto("/checkout", { waitUntil: "networkidle" });
    await expect(visit.getByRole("heading", { level: 1 })).toHaveText("פרטים ומשלוח");
    await expect(visit.getByRole("dialog")).toBeHidden();
    await visit.getByRole("banner").getByRole("link").first().click();
    await expect(visit.getByRole("dialog")).toBeVisible();
    await visit.close();
    await page.goto("/admin/settings");
  });

  await test.step("turning it off keeps its content", async () => {
    await enabled.uncheck();
    await save.click();
    await expect(enabled).not.toBeChecked();
    await expect(title).toHaveValue("מבצע חורף");
    await expect(text).toHaveValue("משלוח חינם\nעד יום שישי");
    await expect(saved).toContainText("נשמרו");
    const visit = await context.newPage();
    await visit.goto("/", { waitUntil: "networkidle" });
    await expect(visit.getByRole("dialog")).toHaveCount(0);
    await visit.close();
  });
});

test("a Merchant shows an Announcement Bar, and turns it off", async ({ page, context }) => {
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });
  const saved = page.getByRole("status");
  const enabled = page.getByLabel("להציג את הפס בחנות");
  const text = page.getByLabel("ההודעה בפס");
  const link = page.getByLabel("קישור (לא חובה)");
  const color = page.getByLabel("צבע הפס");

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הגדרות" }).click();

  await test.step("a mistake keeps what was filled in", async () => {
    await enabled.check();
    await link.fill("www.example.com");
    await color.fill("#aa0000");
    await save.click();
    await expect(page.getByText("צריך למלא הודעה")).toBeVisible();
    await expect(page.getByText("צריך להדביק כתובת מלאה")).toBeVisible();
    await expect(enabled).toBeChecked();
    await expect(color).toHaveValue("#aa0000");
    await text.fill("משלוח חינם בהזמנה מעל 200 ₪, עד סוף השבוע בלבד");
    await link.fill("/products");
    await save.click();
    await expect(saved).toContainText("נשמרו");
  });

  const visit = await context.newPage();
  await visit.setViewportSize({ width: 360, height: 740 });
  const bar = visit.getByRole("complementary", { name: "הודעה מהחנות" });

  await test.step("it shows on every page, in every Theme, and leads to its link", async () => {
    for (const name of ["צבעוני", "קטלוג", "שקט"]) {
      await page.getByRole("radio", { name }).check();
      await save.click();
      await expect(page.getByRole("radio", { name })).toBeChecked();
      await expect(saved).toContainText("נשמרו");
      for (const path of ["/", "/cart"]) {
        await visit.goto(path);
        await expect(bar).toHaveCSS("background-color", "rgb(170, 0, 0)");
        await expect(bar.getByRole("link")).toHaveCSS("color", "rgb(255, 255, 255)");
        expect(await visit.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      }
      await bar.getByRole("link", { name: "משלוח חינם" }).click();
      await expect(visit).toHaveURL("/products");
    }
  });

  await test.step("without a link it is only text", async () => {
    await link.fill("");
    await save.click();
    await expect(link).toHaveValue("");
    await expect(saved).toContainText("נשמרו");
    await visit.goto("/");
    await expect(bar).toContainText("משלוח חינם");
    await expect(bar.getByRole("link")).toHaveCount(0);
  });

  await test.step("turning it off keeps its content", async () => {
    await enabled.uncheck();
    await save.click();
    await expect(enabled).not.toBeChecked();
    await expect(saved).toContainText("נשמרו");
    await expect(text).toHaveValue(/משלוח חינם/);
    await expect(color).toHaveValue("#aa0000");
    await visit.goto("/");
    await expect(visit.getByRole("banner")).toBeVisible();
    await expect(bar).toHaveCount(0);
  });
});

test("a Merchant switches between the Themes", async ({ page }) => {
  const frame = page.locator("[data-theme]");
  const theme = (name: string) => page.getByRole("radio", { name });
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });

  await page.goto("/");
  await expect(frame).toHaveAttribute("data-theme", "quiet");

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הוספת מוצר" }).click();
  await page.getByLabel("שם המוצר").fill("אגרטל במבצע");
  await page.getByLabel("מחיר בשקלים").fill("80");
  await page.getByLabel("מחיר לפני הנחה").fill("100");
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 50, height: 50 } });
  await pickImage(page, { name: "vase.png", mimeType: "image/png", buffer: png });
  await expect(page.getByRole("button", { name: "עריכת התמונה" })).toBeVisible();
  await page.getByRole("button", { name: "שמירת המוצר" }).click();
  await expect(page.getByRole("status")).toBeVisible();

  await page.goto("/admin/settings");
  await expect(theme("שקט")).toBeChecked();

  await test.step("a mistake in another field keeps the choice", async () => {
    await theme("קטלוג").check();
    await page.getByLabel("שם החנות").fill("א".repeat(61));
    await save.click();
    await expect(page.getByText("עד 60 תווים")).toBeVisible();
    await expect(theme("קטלוג")).toBeChecked();
    await page.getByLabel("שם החנות").fill("");
  });

  await test.step("the catalog Theme shows what's on sale, and the saving", async () => {
    await save.click();
    await expect(page.getByRole("status")).toContainText("נשמרו");
    await expect(theme("קטלוג")).toBeChecked();
    await page.goto("/");
    await expect(frame).toHaveAttribute("data-theme", "catalog");
    const deals = page.getByRole("region", { name: "במבצע עכשיו" });
    await expect(deals.getByRole("link", { name: "אגרטל במבצע" })).toBeVisible();
    await expect(deals.getByText("חיסכון של")).toBeVisible();
  });

  await test.step("the colorful Theme marks the Product as on sale", async () => {
    await page.goto("/admin/settings");
    await theme("צבעוני").check();
    await save.click();
    await expect(page.getByRole("status")).toContainText("נשמרו");
    await page.goto("/products");
    await expect(frame).toHaveAttribute("data-theme", "colorful");
    const card = page.getByRole("listitem").filter({ hasText: "אגרטל במבצע" });
    await expect(card.getByText("מבצע", { exact: true })).toBeVisible();
    await expect(card.getByText("חיסכון של")).toBeHidden();
  });

  await test.step("no Theme is wider than a phone", async () => {
    await page.setViewportSize({ width: 360, height: 740 });
    for (const name of ["קטלוג", "צבעוני", "שקט"]) {
      await page.goto("/admin/settings");
      await theme(name).check();
      await save.click();
      await expect(page.getByRole("status")).toContainText("נשמרו");
      for (const path of ["/", "/products", "/products/אגרטל-במבצע"]) {
        await page.goto(path);
        expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      }
    }
  });
});

test("a Merchant changes the two colors of a Theme, and takes them back", async ({ page }) => {
  const colors = (name: string) => page.getByRole("group", { name: `הצבעים של ערכת ${name}` });
  const primary = (name: string) => colors(name).getByLabel("צבע ראשי");
  const reset = (name: string) =>
    colors(name).getByRole("button", { name: "שחזר לברירת מחדל" });
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });
  const footer = page.getByRole("contentinfo");

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הגדרות" }).click();
  await expect(primary("שקט")).toHaveValue("#2b1a2e");
  await expect(reset("שקט")).toBeDisabled();

  await test.step("a mistake in another field keeps the colors", async () => {
    await primary("שקט").fill("#ffe066");
    await primary("קטלוג").fill("#aa0000");
    await page.getByLabel("שם החנות").fill("א".repeat(61));
    await save.click();
    await expect(page.getByText("עד 60 תווים")).toBeVisible();
    await expect(primary("שקט")).toHaveValue("#ffe066");
    await expect(primary("קטלוג")).toHaveValue("#aa0000");
    await page.getByLabel("שם החנות").fill("");
  });

  await test.step("the storefront shows the color, with text that can be read on it", async () => {
    await save.click();
    await expect(page.getByRole("status")).toContainText("נשמרו");
    await expect(primary("קטלוג")).toHaveValue("#aa0000");
    await page.goto("/");
    await expect(footer).toHaveCSS("background-color", "rgb(255, 224, 102)");
    await expect(footer).toHaveCSS("color", "rgb(0, 0, 0)");
  });

  await test.step("the Theme's own colors can come back", async () => {
    await page.goto("/admin/settings");
    await expect(reset("צבעוני")).toBeDisabled();
    await reset("שקט").click();
    await expect(primary("שקט")).toHaveValue("#2b1a2e");
    await reset("קטלוג").click();
    await expect(reset("קטלוג")).toBeDisabled();
    await save.click();
    await expect(page.getByRole("status")).toContainText("נשמרו");
    await page.goto("/");
    await expect(footer).toHaveCSS("background-color", "rgb(43, 26, 46)");
  });
});

test("a Merchant changes how the lists of Products look, and goes back to the Theme's look", async ({
  page,
}) => {
  const theme = (name: string) => page.getByRole("radio", { name });
  const columns = page.getByLabel("מספר המוצרים בשורה");
  const shape = page.getByLabel("צורת התמונות");
  const corners = page.getByLabel("פינות התמונות");
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });
  const saved = page.getByRole("status");
  const grid = page.getByRole("main").getByRole("list").first();
  const image = grid.getByRole("listitem").first().locator("div").first();
  const columnCount = () =>
    grid.evaluate((list) => getComputedStyle(list).gridTemplateColumns.split(" ").length);
  const ratio = () =>
    image.evaluate((box: HTMLElement) => Math.round((box.offsetWidth / box.offsetHeight) * 100));

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הוספת מוצר" }).click();
  await page.getByLabel("שם המוצר").fill("קערה");
  await page.getByLabel("מחיר בשקלים").fill("60");
  await page.getByRole("button", { name: "שמירת המוצר" }).click();
  await expect(saved).toBeVisible();

  await test.step("a mistake in another field keeps the choices", async () => {
    await page.goto("/admin/settings");
    await expect(columns).toHaveValue("");
    await columns.selectOption("3");
    await shape.selectOption("לגובה");
    await corners.selectOption("עגולות");
    await page.getByLabel("שם החנות").fill("א".repeat(61));
    await save.click();
    await expect(page.getByText("עד 60 תווים")).toBeVisible();
    await expect(columns).toHaveValue("3");
    await expect(shape).toHaveValue("portrait");
    await expect(corners).toHaveValue("rounded");
    await page.getByLabel("שם החנות").fill("");
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await expect(columns).toHaveValue("3");
  });

  await test.step("they apply in every Theme, and fit on a phone", async () => {
    for (const name of ["קטלוג", "צבעוני", "שקט"]) {
      await page.goto("/admin/settings");
      await theme(name).check();
      await save.click();
      await expect(saved).toContainText("נשמרו");
      await page.goto("/products");
      expect(await columnCount()).toBe(3);
      expect(await ratio()).toBe(75);
      await expect(image).not.toHaveCSS("border-radius", "0px");
      await page.setViewportSize({ width: 360, height: 740 });
      expect(await columnCount()).toBe(name === "קטלוג" ? 1 : 2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      await page.setViewportSize({ width: 1280, height: 720 });
    }
  });

  await test.step("the Theme's own look can come back", async () => {
    await page.goto("/admin/settings");
    for (const field of [columns, shape, corners]) await field.selectOption("לפי ערכת העיצוב");
    await save.click();
    await expect(saved).toContainText("נשמרו");
    await page.goto("/products");
    expect(await columnCount()).toBe(4);
    expect(await ratio()).toBe(100);
    await expect(image).toHaveCSS("border-radius", "0px");
  });
});

test("a Merchant chooses the fonts of the titles and the text, and takes them back", async ({
  page,
}) => {
  const title = page.getByLabel("פונט לכותרות");
  const body = page.getByLabel("פונט לטקסט");
  const save = page.getByRole("button", { name: "שמירת ההגדרות" });
  const storeTitle = page.getByRole("main").getByRole("heading").first();
  const storeText = page.getByRole("contentinfo");

  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הגדרות" }).click();

  await test.step("the Theme's own fonts are named, also of a Theme that isn't saved yet", async () => {
    await expect(title.locator("option:checked")).toContainText("פרנק רוהל");
    await page.getByRole("radio", { name: "צבעוני" }).check();
    await expect(title.locator("option:checked")).toContainText("רוביק");
    await page.getByRole("radio", { name: "שקט" }).check();
  });

  await test.step("a mistake in another field keeps the fonts", async () => {
    await title.selectOption("secular");
    await body.selectOption("heebo");
    await page.getByLabel("שם החנות").fill("א".repeat(61));
    await save.click();
    await expect(page.getByText("עד 60 תווים")).toBeVisible();
    await expect(title).toHaveValue("secular");
    await expect(body).toHaveValue("heebo");
    await page.getByLabel("שם החנות").fill("");
  });

  await test.step("the storefront shows them, and the Admin Panel keeps its own", async () => {
    await save.click();
    await expect(page.getByRole("status")).toContainText("נשמרו");
    await expect(title).toHaveValue("secular");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCSS("font-family", /^"?Assistant/);
    await page.goto("/products");
    await expect(storeTitle).toHaveCSS("font-family", /^"?Secular One/);
    await expect(storeText).toHaveCSS("font-family", /^"?Heebo/);
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return [...document.fonts].filter((f) => f.status === "loaded").map((f) => f.family);
    });
    expect(loaded.join()).toContain("Secular One");
    expect(loaded.join()).not.toContain("Frank Ruhl");
  });

  await test.step("the Theme's own can come back", async () => {
    await page.goto("/admin/settings");
    await title.selectOption("");
    await body.selectOption("");
    await save.click();
    await expect(page.getByRole("status")).toContainText("נשמרו");
    await page.goto("/products");
    await expect(storeTitle).toHaveCSS("font-family", /^"?Frank Ruhl/);
    await expect(storeText).toHaveCSS("font-family", /^"?Assistant/);
  });
});
