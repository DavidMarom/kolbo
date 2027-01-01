import { sql } from "drizzle-orm";
import {
  boolean,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { variants } from "./catalog";
import { coupons } from "./coupons";
import { agorot, createdAt, id, timestamptz, updatedAt } from "./columns";

export const shippingMethods = pgTable(
  "shipping_methods",
  {
    id: id(),
    name: text().notNull(),
    price: agorot().notNull(),
    /** Shipping is free when the Variants' total is above this. Null means never. */
    freeAbove: agorot(),
    /** Self-pickup needs no delivery address. */
    isSelfPickup: boolean().notNull().default(false),
    position: integer().notNull().default(0),
    createdAt: createdAt(),
  },
  (t) => [
    check("shipping_methods_price_not_negative", sql`${t.price} >= 0`),
    check("shipping_methods_free_above_not_negative", sql`${t.freeAbove} >= 0`),
  ],
);

export const orderStatuses = ["pending_payment", "paid", "fulfilled", "cancelled"] as const;
export const cancellationReasons = ["abandoned", "merchant"] as const;

/**
 * Orders are kept for tax records and never deleted. Shipping and line details are copied from
 * the catalog at checkout, so later edits don't change past Orders.
 */
export const orders = pgTable(
  "orders",
  {
    id: id(),
    /** #1001, #1002… A checkout that fails midway can leave a gap. */
    orderNumber: integer()
      .notNull()
      .unique("orders_order_number_unique")
      .generatedAlwaysAsIdentity({ startWith: 1001 }),
    status: text({ enum: orderStatuses }).notNull().default("pending_payment"),
    cancellationReason: text({ enum: cancellationReasons }),

    // Personal details. Anonymize sets all of these to null and sets anonymizedAt.
    customerName: text(),
    /** Digits only, so that order lookup by phone can compare exactly. */
    customerPhone: text(),
    customerEmail: text(),
    /** ת.ז. or ח.פ. for the Tax Document. */
    customerTaxId: text(),
    deliveryCity: text(),
    /** Street and house number. */
    deliveryStreet: text(),
    /** Apartment, floor, entrance and so on. */
    deliveryDetails: text(),
    deliveryPostalCode: text(),
    note: text(),

    shippingMethodId: uuid().references(() => shippingMethods.id, { onDelete: "set null" }),
    shippingMethodName: text().notNull(),
    isSelfPickup: boolean().notNull(),

    /** Null once the Coupon has been deleted, or if there was none. */
    couponId: uuid().references(() => coupons.id, { onDelete: "set null" }),
    /** As it was at checkout. Null if there was none. */
    couponCode: text(),

    /** After the discounts of the lines, and before the Coupon. */
    linesTotal: agorot().notNull(),
    /** What the Coupon took off linesTotal. */
    couponDiscount: agorot().notNull().default(0),
    shippingPrice: agorot().notNull(),
    total: agorot().notNull(),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
    paidAt: timestamptz(),
    fulfilledAt: timestamptz(),
    cancelledAt: timestamptz(),
    anonymizedAt: timestamptz(),
  },
  (t) => [
    index("orders_status_created_at_idx").on(t.status, t.createdAt),
    index("orders_coupon_id_idx").on(t.couponId),
    check(
      "orders_status_valid",
      sql`${t.status} in ('pending_payment', 'paid', 'fulfilled', 'cancelled')`,
    ),
    check(
      "orders_cancellation_reason_valid",
      sql`${t.cancellationReason} in ('abandoned', 'merchant')`,
    ),
    check(
      "orders_status_matches_timestamps",
      sql`case ${t.status}
        when 'pending_payment' then num_nonnulls(${t.paidAt}, ${t.fulfilledAt}, ${t.cancelledAt}) = 0
        when 'paid' then ${t.paidAt} is not null and num_nonnulls(${t.fulfilledAt}, ${t.cancelledAt}) = 0
        when 'fulfilled' then ${t.paidAt} is not null and ${t.fulfilledAt} is not null and ${t.cancelledAt} is null
        else ${t.cancelledAt} is not null
      end`,
    ),
    check(
      "orders_cancellation_reason_only_when_cancelled",
      sql`(${t.status} = 'cancelled') = (${t.cancellationReason} is not null)`,
    ),
    check(
      "orders_abandoned_never_paid",
      sql`${t.cancellationReason} is distinct from 'abandoned' or ${t.paidAt} is null`,
    ),
    check(
      "orders_customer_details_present_or_anonymized",
      sql`case when ${t.anonymizedAt} is null
        then num_nulls(${t.customerName}, ${t.customerPhone}, ${t.customerEmail}) = 0
          and (${t.isSelfPickup} or num_nulls(${t.deliveryCity}, ${t.deliveryStreet}) = 0)
        else num_nonnulls(${t.customerName}, ${t.customerPhone}, ${t.customerEmail}, ${t.customerTaxId}, ${t.deliveryCity}, ${t.deliveryStreet}, ${t.deliveryDetails}, ${t.deliveryPostalCode}, ${t.note}) = 0
      end`,
    ),
    check(
      "orders_totals_add_up",
      sql`${t.linesTotal} >= 0 and ${t.shippingPrice} >= 0 and ${t.total} = ${t.linesTotal} - ${t.couponDiscount} + ${t.shippingPrice}`,
    ),
    check(
      "orders_coupon_discount_valid",
      sql`${t.couponDiscount} between 0 and ${t.linesTotal}
        and (${t.couponDiscount} = 0 or ${t.couponCode} is not null)`,
    ),
  ],
);

/** One Variant in an Order, as it was when the Customer bought it. */
export const orderLines = pgTable(
  "order_lines",
  {
    id: id(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id),
    /** Null once the Variant has been deleted from the catalog. */
    variantId: uuid().references(() => variants.id, { onDelete: "set null" }),
    productName: text().notNull(),
    /** The Variant's option values, in display order. Empty for a default Variant. */
    options: jsonb().$type<{ name: string; value: string }[]>().notNull().default([]),
    unitPrice: agorot().notNull(),
    quantity: integer().notNull(),
    /** Off the whole line, for an Add-on. The Customer pays unitPrice * quantity - discount. */
    discount: agorot().notNull().default(0),
    /** How many of the quantity weren't in stock when the Order was Paid. Set by takeStock(). */
    missingQuantity: integer().notNull().default(0),
    position: integer().notNull().default(0),
  },
  (t) => [
    unique("order_lines_order_id_variant_id_unique").on(t.orderId, t.variantId),
    index("order_lines_variant_id_idx").on(t.variantId),
    check("order_lines_unit_price_not_negative", sql`${t.unitPrice} >= 0`),
    check("order_lines_quantity_positive", sql`${t.quantity} > 0`),
    check(
      "order_lines_discount_valid",
      sql`${t.discount} between 0 and ${t.unitPrice} * ${t.quantity}`,
    ),
    check(
      "order_lines_missing_quantity_valid",
      sql`${t.missingQuantity} between 0 and ${t.quantity}`,
    ),
  ],
);
