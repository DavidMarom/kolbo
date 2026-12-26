// Starts what the browser test needs: a fresh database and the built Store.
import { spawn } from "node:child_process";
import { cpSync } from "node:fs";
import setupDatabase from "../global-setup.ts";
import { ADMIN_EMAIL, ADMIN_PASSWORD, E2E_DATABASE_URL, STORE_PORT, STORE_URL } from "./config.ts";

process.env.TEST_DATABASE_URL = E2E_DATABASE_URL;
await setupDatabase(); // Also points DATABASE_URL at the new database.

// The same server that the Docker image runs. The build leaves static files out of it.
cpSync(".next/static", ".next/standalone/.next/static", { recursive: true });
const store = spawn("node", [".next/standalone/server.js"], {
  stdio: "inherit",
  env: {
    ...process.env,
    PORT: `${STORE_PORT}`,
    APP_URL: STORE_URL,
    ADMIN_EMAIL,
    ADMIN_PASSWORD,
  },
});
store.on("exit", (code) => process.exit(code ?? 1));
for (const signal of ["SIGINT", "SIGTERM"] as const) {
  process.on(signal, () => store.kill(signal));
}
