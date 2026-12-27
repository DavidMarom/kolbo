import type { Page } from "@playwright/test";

type File = { name: string; mimeType: string; buffer: Buffer };

/** Uploads a file in the dialog that opens from the image. An image also closes the dialog. */
export async function pickImage(page: Page, file: File) {
  const dialog = page.getByRole("dialog");
  if (!(await dialog.isVisible())) {
    await page.getByRole("button", { name: /^(הוספת|עריכת) (תמונה|התמונה|לוגו|הלוגו)$/ }).click();
  }
  const chooser = page.waitForEvent("filechooser");
  await dialog.getByRole("button", { name: "העלאת תמונה חדשה" }).click();
  await (await chooser).setFiles(file);
}
