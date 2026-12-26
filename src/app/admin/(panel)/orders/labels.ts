import type { orders } from "@/db/schema";
import type { OrderStatus } from "@/orders/orders";

export const statusLabels: Record<OrderStatus, string> = {
  pending_payment: "ממתינה לתשלום",
  paid: "שולמה",
  fulfilled: "נמסרה או נשלחה",
  cancelled: "בוטלה",
};

export function describeStatus({
  status,
  cancellationReason,
}: Pick<typeof orders.$inferSelect, "status" | "cancellationReason">): string {
  return cancellationReason === "abandoned" ? "בוטלה, לא שולמה בזמן" : statusLabels[status];
}

// The server's own time zone is usually UTC.
const dateTime = new Intl.DateTimeFormat("he-IL", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "Asia/Jerusalem",
});

export function formatDateTime(date: Date): string {
  return dateTime.format(date);
}
