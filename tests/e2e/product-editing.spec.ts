import { expect, test, type Page } from "@playwright/test";
import { ADMIN_EMAIL, ADMIN_PASSWORD } from "./config";
import { pickImage } from "./pick-image";

/** A picture of one color, made by the browser. Noise makes the file as heavy as a real photo. */
async function picture(page: Page, width: number, height: number, noise = false) {
  const base64 = await page.evaluate(
    ([width, height, noise]) => {
      const canvas = document.createElement("canvas");
      canvas.width = width;
      canvas.height = height;
      const context = canvas.getContext("2d")!;
      context.fillStyle = "#1d4ed8";
      context.fillRect(0, 0, width, height);
      if (noise) {
        const pixels = context.getImageData(0, 0, width, height);
        const words = new Uint32Array(pixels.data.buffer);
        let seed = 1;
        for (let i = 0; i < words.length; i++) {
          seed = (Math.imul(seed, 1103515245) + 12345) >>> 0;
          words[i] = seed | 0xff000000;
        }
        context.putImageData(pixels, 0, 0);
      }
      return canvas.toDataURL("image/png").split(",")[1]!;
    },
    [width, height, noise] as const,
  );
  return { name: "photo.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64") };
}

test("a Merchant edits a Product, changes its image and deletes it", async ({ page }) => {
  await page.goto("/admin/sign-in");
  await page.getByLabel("כתובת מייל").fill(ADMIN_EMAIL);
  await page.getByLabel("סיסמה").fill(ADMIN_PASSWORD);
  await page.getByRole("button", { name: "כניסה" }).click();
  await page.getByRole("link", { name: "הוספת מוצר" }).click();

  const form = page.locator("form", { has: page.getByLabel("שם המוצר") });
  const editImage = form.getByRole("button", { name: "עריכת התמונה" });
  const image = editImage.locator("img");
  const save = page.getByRole("button", { name: "שמירת המוצר" });

  await test.step("a file that isn't an image is explained", async () => {
    await pickImage(page, {
      name: "notes.png",
      mimeType: "image/png",
      buffer: Buffer.from("not an image"),
    });
    await expect(page.getByText("לא הצלחנו לקרוא את הקובץ")).toBeVisible();
  });

  await test.step("a large photo is shrunk, and survives a mistake in another field", async () => {
    const photo = await picture(page, 3000, 2000, true);
    expect(photo.buffer.length).toBeGreaterThan(10_000_000);
    await pickImage(page, photo);
    await expect(image).toBeVisible();
    await page.getByLabel("שם המוצר").fill("ספל");
    await save.click();
    await expect(page.getByText("המוצר לא נשמר")).toBeVisible();
    await expect(image).toBeVisible();
    await page.getByLabel("מחיר בשקלים").fill("35");
    await save.click();
    await expect(page.getByRole("status")).toContainText("נוסף ומופיע בחנות");
  });

  const imageInStore = page.getByRole("img", { name: "ספל" });
  const loadedWidth = () => imageInStore.evaluate((img: HTMLImageElement) => img.naturalWidth);

  await test.step("the image shows in the storefront, and browsers may keep it", async () => {
    await page.goto(`/products/${encodeURIComponent("ספל")}`);
    await expect.poll(loadedWidth).toBe(1600);
    const response = await page.request.get((await imageInStore.getAttribute("src"))!);
    expect(response.headers()["cache-control"]).toContain("immutable");
    expect(response.headers()["content-type"]).toBe("image/webp");
  });

  await test.step("the Product is edited and its image replaced", async () => {
    await page.goto("/admin/products");
    await page.getByRole("link", { name: "עריכה: ספל" }).click();
    await expect(page.getByLabel("מחיר בשקלים")).toHaveValue("35.00");
    await page.getByLabel("מחיר בשקלים").fill("40");
    await pickImage(page, await picture(page, 300, 300));
    await expect(image).toHaveAttribute("src", /^blob:/);
    await save.click();
    await expect(page.getByRole("status")).toContainText("עודכן");
    await page.getByRole("link", { name: "לצפייה בחנות" }).click();
    await expect(page.getByText("40.00")).toBeVisible();
    await expect.poll(loadedWidth).toBe(300);
  });

  await test.step("the image is removed", async () => {
    await page.goto("/admin/products");
    await page.getByRole("link", { name: "עריכה: ספל" }).click();
    await editImage.click();
    await page.getByRole("button", { name: "הסרת התמונה" }).click();
    await expect(image).toBeHidden();
    await save.click();
    await expect(page.getByRole("status")).toContainText("עודכן");
    await page.goto(`/products/${encodeURIComponent("ספל")}`);
    await expect(page.getByRole("heading", { name: "ספל" })).toBeVisible();
    await expect(imageInStore).toHaveCount(0);
  });

  await test.step("the Product is deleted after a confirmation", async () => {
    await page.goto("/admin/products");
    await page.getByRole("link", { name: "מחיקה: ספל" }).click();
    await expect(page.getByText('למחוק את "ספל"?')).toBeVisible();
    await page.getByRole("button", { name: "מחיקת המוצר" }).click();
    await expect(page.getByRole("status")).toContainText("המוצר נמחק");
    await expect(page.getByRole("link", { name: "ספל" })).toHaveCount(0);
    const response = await page.goto(`/products/${encodeURIComponent("ספל")}`);
    expect(response?.status()).toBe(404);
  });
});
