import { receiveNotification } from "@/payments/payments";
import { readNotification } from "@/payments/tranzila";

const MAX_LENGTH = 20_000;

/**
 * Tranzila's server-to-server notification. Anyone can call this address, so a notification is only
 * a reason to ask Tranzila about the transaction. Tranzila sends it again until it's answered "OK".
 */
export async function POST(request: Request) {
  if (Number(request.headers.get("content-length") ?? 0) > MAX_LENGTH) {
    return new Response("Too long", { status: 413 });
  }
  const notification = readNotification(new URLSearchParams(await request.text()));
  try {
    if (!notification || (await receiveNotification(notification))) return new Response("OK");
  } catch (error) {
    console.error("Handling a Tranzila notification failed:", error);
  }
  return new Response("Try again", { status: 500 });
}
