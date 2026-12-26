/** Next.js calls this once, when the server starts. */
export async function register() {
  // Vercel pauses the server between requests, so a timer can't be trusted there. The checkout and the
  // Orders screen check for overdue Orders themselves.
  if (process.env.NEXT_RUNTIME === "nodejs" && !process.env.VERCEL) {
    const { scheduleAbandonedOrders } = await import("./orders/schedule");
    scheduleAbandonedOrders();
  }
}
