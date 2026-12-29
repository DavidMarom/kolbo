// Starts what the browser test needs: a fresh database and the built Store.
import { spawn } from "node:child_process";
import { cpSync } from "node:fs";
import setupDatabase from "../global-setup.ts";
import {
  ADMIN_EMAIL,
  ADMIN_PASSWORD,
  E2E_DATABASE_URL,
  PAYING_STORE_PORT,
  PAYING_STORE_URL,
  SETUP_STORE_PORT,
  SETUP_STORE_URL,
  STORE_PORT,
  STORE_URL,
} from "./config.ts";

process.env.TEST_DATABASE_URL = E2E_DATABASE_URL;
await setupDatabase(); // Also points DATABASE_URL at the new database.

// The same server that the Docker image runs. The build leaves static files out of it.
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
const start = (port: number, env: Record<string, string>, nodeArgs: string[] = []) =>
  spawn("node", [...nodeArgs, ".next/standalone/server.js"], {
    stdio: "inherit",
    env: {
      ...process.env,
      PORT: `${port}`,
      ADMIN_EMAIL,
      ADMIN_PASSWORD,
      TRANZILA_TERMINAL: "",
      TRANZILA_APP_KEY: "",
      TRANZILA_SECRET: "",
      ...env,
    },
  });
const fakeTranzila = new URL("./fake-tranzila.ts", import.meta.url).href;
const stores = [
  start(
    PAYING_STORE_PORT,
    {
      APP_URL: PAYING_STORE_URL,
      TRANZILA_TERMINAL: "test",
      TRANZILA_APP_KEY: "key",
      TRANZILA_SECRET: "secret",
    },
    ["--import", fakeTranzila],
  ),
  start(SETUP_STORE_PORT, { APP_URL: SETUP_STORE_URL, ADMIN_EMAIL: "", ADMIN_PASSWORD: "" }),
  start(STORE_PORT, { APP_URL: STORE_URL }),
];
for (const store of stores) store.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => stores.forEach((store) => store.kill(signal)));
}
