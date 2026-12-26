export const STORE_PORT = 3100;
export const STORE_URL = `http://localhost:${STORE_PORT}`;
export const ADMIN_EMAIL = "merchant@example.com";
export const ADMIN_PASSWORD = "correct-horse-battery";
export const E2E_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? "postgres://kolbo:kolbo@localhost:5432/kolbo_e2e_test";
