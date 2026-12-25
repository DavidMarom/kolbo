// Starts what the browser test needs: a fresh database, an SMTP server that keeps the emails it
// gets, and the built Store. GET http://localhost:MAIL_PORT returns the emails as JSON.
import { spawn } from "node:child_process";
import { cpSync } from "node:fs";
import { createServer } from "node:http";
import { SMTPServer } from "smtp-server";
import setupDatabase from "../global-setup.ts";
import { ADMIN_EMAIL, MAIL_PORT, SMTP_PORT, STORE_PORT, STORE_URL } from "./config.ts";

process.env.TEST_DATABASE_URL ??= "postgres://kolbo:kolbo@localhost:5432/kolbo_e2e_test";
await setupDatabase(); // Also points DATABASE_URL at the new database.

const emails: { to: string[]; raw: string }[] = [];

new SMTPServer({
  authOptional: true,
  disabledCommands: ["STARTTLS"],
  onData(stream, session, done) {
    const chunks: Buffer[] = [];
    stream.on("data", (chunk) => chunks.push(chunk));
    stream.on("end", () => {
      const to = session.envelope.rcptTo.map((recipient) => recipient.address);
      emails.push({ to, raw: Buffer.concat(chunks).toString() });
      done();
    });
  },
}).listen(SMTP_PORT, "127.0.0.1");

createServer((_request, response) => {
  response.setHeader("Content-Type", "application/json").end(JSON.stringify(emails));
}).listen(MAIL_PORT, "127.0.0.1");

// The same server that the Docker image runs. The build leaves static files out of it.
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
const store = spawn("node", [".next/standalone/server.js"], {
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: `${STORE_PORT}`,
    APP_URL: STORE_URL,
    ADMIN_EMAIL,
    SMTP_HOST: "127.0.0.1",
    SMTP_PORT: `${SMTP_PORT}`,
    SMTP_USER: "",
    SMTP_FROM: "store@example.com",
  },
});
store.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => store.kill(signal));
}
