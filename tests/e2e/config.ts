export const STORE_PORT = 3100;
export const STORE_URL = `http://localhost:${STORE_PORT}`;
// The same Store with the Tranzila variables set, and a stand-in for its API.
export const PAYING_STORE_PORT = 3101;
export const PAYING_STORE_URL = `http://localhost:${PAYING_STORE_PORT}`;
// The same Store with no ADMIN_EMAIL and ADMIN_PASSWORD.
export const SETUP_STORE_PORT = 3102;
export const SETUP_STORE_URL = `http://localhost:${SETUP_STORE_PORT}`;
// The same Store as Vercel runs it from a repository of its own, and a stand-in for GitHub's API.
export const VERCEL_STORE_PORT = 3103;
export const VERCEL_STORE_URL = `http://localhost:${VERCEL_STORE_PORT}`;
export const ADMIN_EMAIL = "merchant@example.com";
export const ADMIN_PASSWORD = "correct-horse-battery";
export const E2E_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://kolbo:kolbo@localhost:5432/kolbo_e2e_test";
