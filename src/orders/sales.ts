import { and, asc, eq, gte, inArray, sql } from "drizzle-orm";
import { getDb } from "@/db";
import { orders } from "@/db/schema";

// Days begin at midnight in Israel. The database's own time zone is usually UTC.
const TIME_ZONE = sql.raw(`'Asia/Jerusalem'`);

/**
 * How many Orders were Paid today, this week (from Sunday) and this month, and their total with
 * shipping. They count by when they were Paid. One that was Paid and then Cancelled was refunded in
 * full, so it isn't a sale.
 */
export async function getSales(now = new Date()) {
  const local = sql`(${now.toISOString()}::timestamptz at time zone ${TIME_ZONE})`;
  const day = sql`date_trunc('day', ${local}) at time zone ${TIME_ZONE}`;
  // Postgres weeks begin on Monday.
  const week = sql`(date_trunc('week', ${local} + interval '1 day') - interval '1 day') at time zone ${TIME_ZONE}`;
  const month = sql`date_trunc('month', ${local}) at time zone ${TIME_ZONE}`;
  const since = (start: typeof day) => ({
    count: sql<number>`count(*) filter (where ${orders.paidAt} >= ${start})`.mapWith(Number),
    total: sql<number>`coalesce(sum(${orders.total}) filter (where ${orders.paidAt} >= ${start}), 0)`.mapWith(
      Number,
    ),
  });
  const [sales] = await getDb()
    .select({ today: since(day), week: since(week), month: since(month) })
    .from(orders)
    .where(
      and(
        inArray(orders.status, ["paid", "fulfilled"]),
        // The week can begin in the previous month.
        gte(orders.paidAt, sql`least(${week}, ${month})`),
      ),
    );
  return sales!;
}

/** The Paid Orders that weren't Fulfilled yet: the ones that wait longest, and how many in all. */
export async function listOrdersToFulfill(limit: number) {
  const isPaid = eq(orders.status, "paid");
  const [rows, total] = await Promise.all([
    getDb()
      .select()
      .from(orders)
      .where(isPaid)
      .orderBy(asc(orders.paidAt), asc(orders.orderNumber))
      .limit(limit),
    getDb().$count(orders, isPaid),
  ]);
  return { orders: rows, total };
}
