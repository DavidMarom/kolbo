import nodemailer from "nodemailer";

export type Email = { subject: string; text: string; html: string };

/** Sends an email through the Store's SMTP server. */
export async function sendEmail(email: Email & { to: string }) {
  const { SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM } = process.env;
  if (!SMTP_HOST || !SMTP_FROM) {
    // Production logs must not contain sign-in links.
    if (process.env.NODE_ENV === "development") {
      console.log(`SMTP is not set, so this email was not sent.\nTo: ${email.to}\n${email.text}`);
      return;
    }
    throw new Error("SMTP_HOST and SMTP_FROM must be set. See .env.example.");
  }

  const port = Number(SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: SMTP_HOST,
    port,
    secure: port === 465,
    auth: SMTP_USER ? { user: SMTP_USER, pass: SMTP_PASSWORD } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 20_000,
  });
  await transport.sendMail({ from: SMTP_FROM, ...email });
}
