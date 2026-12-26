import { abandonOverdueOrders } from "./abandon";

const INTERVAL_MS = 5 * 60 * 1000;

async function run() {
  try {
    const count = await abandonOverdueOrders();
    if (count > 0) console.log(`Cancelled ${count} Abandoned Orders.`);
  } catch (error) {
    // The database may be down for a moment. The next run catches up.
    console.error("Cancelling Abandoned Orders failed:", error);
  }
}

/** Cancels Abandoned Orders now and every few minutes, for as long as the server runs. */
export function scheduleAbandonedOrders() {
  void run();
  setInterval(run, INTERVAL_MS).unref();
}
