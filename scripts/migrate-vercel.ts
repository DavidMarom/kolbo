// Brings the database up to date at the end of a Vercel build, just before the new version goes live.
// Preview deployments skip it, because they may share the live Store's database.
if (process.env.VERCEL_ENV === "production") {
  await import("./migrate.ts");
} else {
  console.log("Not a production deployment, so the database migrations were skipped.");
}

export {};
