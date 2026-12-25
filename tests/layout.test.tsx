import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import RootLayout from "@/app/layout";

it("renders every page in Hebrew, right to left", () => {
  const html = renderToStaticMarkup(<RootLayout>תוכן</RootLayout>);
  expect(html).toContain('<html lang="he" dir="rtl">');
});
