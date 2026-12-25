import { defineConfig } from "drizzle-kit";

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/db/schema/index.ts",
  out: "./drizzle",
  // Must match the client in src/db/index.ts.
  casing: "snake_case",
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
});
