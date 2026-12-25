import type { Email } from "./send";

export function signInEmail(url: string, lifetimeMinutes: number): Email {
  const note = `הקישור תקף ל-${lifetimeMinutes} דקות ולשימוש אחד. אם לא ביקשת להיכנס, אפשר להתעלם מההודעה.`;
  return {
    subject: "קישור כניסה לניהול החנות",
    text: `כניסה לניהול החנות:\n${url}\n\n${note}\n`,
    html: `<!doctype html>
<html lang="he" dir="rtl">
  <body style="font-family: Arial, sans-serif; line-height: 1.6">
    <p>לכניסה לניהול החנות:</p>
    <p><a href="${url}">כניסה לניהול החנות</a></p>
    <p>${note}</p>
  </body>
</html>`,
  };
}
