import { sql } from "drizzle-orm";
import { check, date, integer, pgTable, text } from "drizzle-orm/pg-core";
import { agorot, createdAt, id } from "./columns";

/** How often a Coupon was used isn't kept here. It's the number of Paid Orders that have it. */
export const coupons = pgTable(
  "coupons",
  {
    id: id(),
    /** As normalizeCode() writes it, so that the Customer can type it in any case. */
    code: text().notNull().unique("coupons_code_unique"),
    /** Exactly one of the two discounts is set. */
    discountPercent: integer(),
    discountAmount: agorot(),
    /** The last day that it can be used, in Israel. Null means no end. */
    lastDay: date({ mode: "string" }),
    /** Null means no limit. */
    maxUses: integer(),
    createdAt: createdAt(),
  },
  (t) => [
    check("coupons_one_discount", sql`num_nonnulls(${t.discountPercent}, ${t.discountAmount}) = 1`),
    check("coupons_discount_percent_valid", sql`${t.discountPercent} between 1 and 100`),
    check("coupons_discount_amount_positive", sql`${t.discountAmount} > 0`),
    check("coupons_max_uses_positive", sql`${t.maxUses} > 0`),
  ],
);
