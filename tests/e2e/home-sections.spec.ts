import { expect, test } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";
import { emptyStore } from "./empty-store";

test("a Merchant arranges the homepage", async ({ page }) => {
  const save = page.getByRole("button", { name: "שמירת עמוד הבית" });
  const saved = page.getByRole("status").filter({ hasText: "נשמר" });
  const visible = (name: string) => page.getByRole("checkbox", { name: `מוצג: ${name}` });
  const headings = page.getByRole("main").getByRole("heading", { level: 2 });
  const rows = page.getByRole("main").getByRole("listitem").getByRole("heading", { level: 2 });
  const openForm = () => page.goto("/admin/home");

  await emptyStore();
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הוספת מוצר" }).click();
  await page.getByLabel("שם המוצר").fill("אגרטל");
  await page.getByLabel("מחיר בשקלים").fill("60");
  await page.getByRole("button", { name: "שמירת המוצר" }).click();
  await expect(page.getByRole("status")).toBeVisible();
  await page.getByRole("link", { name: "עמוד הבית" }).click();

  await test.step("a text has to say something", async () => {
    await expect(rows).toHaveText(["התמונה הגדולה", "מוצרים", "קטגוריות"]);
    await expect(save).toBeDisabled();
    await page.getByRole("button", { name: "הוספת אזור טקסט" }).click();
    await expect(page.getByLabel("כותרת")).toBeFocused();
    await save.click();
    await expect(page.getByText("צריך למלא כותרת או טקסט")).toBeVisible();
    await page.getByLabel("כותרת").fill("מי אנחנו");
    await page.getByLabel("טקסט", { exact: true }).fill("חנות משפחתית\nמאז 1980");
  });

  await test.step("it moves up with the keyboard, and keeps the focus", async () => {
    const up = page.getByRole("button", { name: "הזזה למעלה: טקסט: מי אנחנו" });
    await up.focus();
    for (const place of [3, 2, 1]) {
      await page.keyboard.press("Enter");
      await expect(page.getByText(`מקום ${place} מתוך 4`)).toBeAttached();
      if (place > 1) await expect(up).toBeFocused();
    }
    await expect(up).toBeDisabled();
    await expect(
      page.getByRole("button", { name: "הזזה למטה: טקסט: מי אנחנו" }),
    ).toBeFocused();
    await save.click();
    await expect(saved).toBeVisible();
    await expect(rows).toHaveText(["טקסט", "התמונה הגדולה", "מוצרים", "קטגוריות"]);
    await page.goto("/");
    await expect(headings).toHaveText(["מי אנחנו", "המוצרים שלנו"]);
    await expect(page.getByText("חנות משפחתית")).toBeVisible();
  });

  await test.step("the order stays when the Theme changes", async () => {
    for (const theme of ["צבעוני", "קטלוג"]) {
      await page.goto("/admin/settings");
      await page.getByRole("radio", { name: theme }).check();
      await page.getByRole("button", { name: "שמירת ההגדרות" }).click();
      await expect(saved).toBeVisible();
      await page.setViewportSize({ width: 360, height: 740 });
      await page.goto("/");
      await expect(headings.first()).toHaveText("מי אנחנו");
      await expect(headings).toHaveCount(2);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      await openForm();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      await page.setViewportSize({ width: 1280, height: 720 });
    }
    // The Categories are at the side, so they can only be hidden.
    await expect(rows).toHaveText([
      "קטגוריות",
      "טקסט",
      "התמונה הגדולה",
      "במבצע עכשיו",
      "מוצרים",
    ]);
    await expect(page.getByRole("button", { name: "הזזה למטה: קטגוריות" })).toHaveCount(0);
  });

  await test.step("Sections can be hidden, but not all of them", async () => {
    for (const name of ["קטגוריות", "במבצע עכשיו", "מוצרים", "טקסט: מי אנחנו"]) {
      await visible(name).uncheck();
    }
    await save.click();
    await expect(page.getByText("צריך להשאיר לפחות אזור אחד")).toBeVisible();
    await expect(visible("מוצרים")).not.toBeChecked();
    await visible("טקסט: מי אנחנו").check();
    await save.click();
    await expect(saved).toBeVisible();
    await page.goto("/");
    await expect(headings).toHaveText(["מי אנחנו"]);
  });

  await test.step("a text can be deleted", async () => {
    await openForm();
    await visible("מוצרים").check();
    await page.getByRole("button", { name: "מחיקה: טקסט: מי אנחנו" }).click();
    await save.click();
    await expect(saved).toBeVisible();
    await page.goto("/");
    await expect(headings).toHaveText(["כל המוצרים"]);
  });

  await emptyStore();
});
