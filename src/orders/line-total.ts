import { joinOptions } from "@/catalog/variants";
import type { orderLines } from "@/db/schema";

type OrderLine = typeof orderLines.$inferSelect;

/** What the Customer pays for a line of an Order, after its discount. */
export const orderLineTotal = (line: Pick<OrderLine, "unitPrice" | "quantity" | "discount">) =>
  line.unitPrice * line.quantity - line.discount;

/** A line of an Order, as the summary shows it. */
export const toSummaryLine = (line: OrderLine) => ({
  id: line.id,
  productName: line.productName,
  variantName: joinOptions(line.options),
  quantity: line.quantity,
  discount: line.discount,
  lineTotal: orderLineTotal(line),
});
