import { expect, test, type Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";
import { pickImage } from "./pick-image";

/** A picture of a shirt in one color, made by the browser. */
async function picture(page: Page, color: string) {
  const base64 = await page.evaluate((color) => {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 400;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "#f1efe9";
    context.fillRect(0, 0, 400, 400);
    context.fillStyle = color;
    context.fill(
      new Path2D(
        "M140 80 L60 130 L90 190 L125 170 V330 H275 V170 L310 190 L340 130 L260 80 Q200 125 140 80Z",
      ),
    );
    return canvas.toDataURL("image/png").split(",")[1]!;
  }, color);
  return { name: "shirt.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

test("a Merchant chooses the Main Image of a Product with several images", async ({ page }) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הוספת מוצר" }).click();

  const save = page.getByRole("button", { name: "שמירת המוצר" });
  const choice = page.getByRole("radiogroup", { name: "תמונה ראשית" });

  await page.getByLabel("שם המוצר").fill("חולצת פסים");
  await page.getByLabel("מחיר בשקלים").fill("80");
  await page.getByRole("button", { name: "כחול", exact: true }).click();
  await page.getByRole("button", { name: "אדום", exact: true }).click();
  await save.click();
  await page.getByRole("link", { name: "מחיר ותמונה לכל שילוב" }).click();
  for (const [name, color] of [
    ["כחול", "#27408b"],
    ["אדום", "#b3261e"],
  ] as const) {
    await page.getByRole("link", { name: `הוספת תמונה: ${name}` }).click();
    await pickImage(page, await picture(page, color));
    await expect(page.getByRole("button", { name: "עריכת התמונה" })).toBeVisible();
    await page.getByRole("button", { name: "שמירת התמונה" }).click();
    await expect(page.getByRole("status")).toContainText("התמונה נשמרה");
  }

  await page.getByRole("link", { name: "בעמוד עריכת המוצר" }).click();
  await expect(choice.getByRole("radio", { name: "כחול" })).toBeChecked();
  const red = (await choice
    .locator("label", { hasText: "אדום" })
    .locator("img")
    .getAttribute("src"))!;

  await test.step("a mistake in another field keeps the choice", async () => {
    await choice.getByRole("radio", { name: "אדום" }).check();
    await page.getByLabel("שם המוצר").fill("");
    await save.click();
    await expect(page.getByText("המוצר לא נשמר")).toBeVisible();
    await expect(choice.getByRole("radio", { name: "אדום" })).toBeChecked();
  });

  await page.getByLabel("שם המוצר").fill("חולצת פסים");
  await save.click();
  await expect(page.getByRole("status")).toContainText("עודכן");
  await expect(page.getByRole("row", { name: "חולצת פסים" }).locator("img")).toHaveAttribute(
    "src",
    red,
  );

  await test.step("the storefront shows it in lists, and opens the Product on it", async () => {
    await page.goto("/products");
    const card = page.getByRole("listitem").filter({ hasText: "חולצת פסים" });
    await expect(card.locator("img")).toHaveAttribute("src", red);
    await card.getByRole("link").click();
    await expect(page.getByRole("img", { name: "חולצת פסים" })).toHaveAttribute("src", red);
    await expect(page.getByRole("radio", { name: "אדום" })).toBeChecked();
  });
});
