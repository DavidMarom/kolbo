// The database schema, one file per area, re-exported here.
// After a change, run `npm run db:generate` and commit the SQL it writes to drizzle/.
// Columns are camelCase here and snake_case in the database, converted by Drizzle's casing option.
export * from "./catalog";
export * from "./images";
export * from "./coupons";
export * from "./orders";
export * from "./billing";
export * from "./merchants";
export * from "./store-settings";
export * from "./tranzila-settings";
export * from "./github-connection";
export * from "./restore-chunks";
export * from "./relations";
