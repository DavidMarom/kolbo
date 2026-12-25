import { sql } from "drizzle-orm";
import {
  type AnyPgColumn,
  check,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  uniqueIndex,
  uuid,
} from "drizzle-orm/pg-core";
import { agorot, createdAt, id, timestamptz, updatedAt } from "./columns";
import { orders } from "./orders";

// GUESS: this file was designed before the open Tranzila and Green Invoice questions at the end
// of docs/v1-scope.md were answered. Fields marked GUESS may change once they are. Statuses and
// kinds are text with a check, not Postgres enums, so that changing them is a one-line migration.

export const paymentKinds = ["charge", "refund"] as const;
export const paymentStatuses = ["pending", "succeeded", "failed"] as const;

/**
 * One attempt to charge or refund an Order through the Payment Clearing Provider. An Order can
 * have several failed charges before one succeeds. The Order's own status decides if it's Paid.
 */
export const payments = pgTable(
  "payments",
  {
    id: id(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id),
    kind: text({ enum: paymentKinds }).notNull(),
    status: text({ enum: paymentStatuses }).notNull().default("pending"),
    amount: agorot().notNull(),
    /** Number of Installments. 1 is a single charge. */
    installments: integer().notNull().default(1),
    /** For a refund, the charge it returns. */
    refundedPaymentId: uuid().references((): AnyPgColumn => payments.id),
    /** GUESS: one id per transaction, which makes a repeated notification harmless. */
    providerTransactionId: text(),
    /**
     * GUESS: the provider's last response, for support. Never store card data here, and clear it
     * when the Order is Anonymized.
     */
    providerResponse: jsonb(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    completedAt: timestamptz(),
  },
  (t) => [
    index("payments_order_id_idx").on(t.orderId),
    uniqueIndex("payments_provider_transaction_id_unique").on(t.kind, t.providerTransactionId),
    // A charge is refunded in full and only once. A failed refund can be tried again.
    uniqueIndex("payments_one_refund_per_charge")
      .on(t.refundedPaymentId)
      .where(sql`${t.status} <> 'failed'`),
    check("payments_kind_valid", sql`${t.kind} in ('charge', 'refund')`),
    check("payments_status_valid", sql`${t.status} in ('pending', 'succeeded', 'failed')`),
    check(
      "payments_refund_has_charge",
      sql`(${t.kind} = 'refund') = (${t.refundedPaymentId} is not null)`,
    ),
    check("payments_amount_positive", sql`${t.amount} > 0`),
    check("payments_installments_positive", sql`${t.installments} >= 1`),
  ],
);

/** GUESS: an exempt dealer may need another document than credit_invoice to cancel a receipt. */
export const taxDocumentKinds = ["tax_invoice_receipt", "receipt", "credit_invoice"] as const;
export const taxDocumentStatuses = ["pending", "issued"] as const;

/** A legal document from the Invoicing Provider. It stays pending, and is retried, until issued. */
export const taxDocuments = pgTable(
  "tax_documents",
  {
    id: id(),
    orderId: uuid()
      .notNull()
      .references(() => orders.id),
    kind: text({ enum: taxDocumentKinds }).notNull(),
    status: text({ enum: taxDocumentStatuses }).notNull().default("pending"),
    /** For a document that cancels another one, the document it cancels. */
    creditedDocumentId: uuid().references((): AnyPgColumn => taxDocuments.id),

    failedAttempts: integer().notNull().default(0),
    lastError: text(),
    nextAttemptAt: timestamptz(),

    /** GUESS: what the provider returns for an issued document. */
    providerDocumentId: text().unique("tax_documents_provider_document_id_unique"),
    documentNumber: text(),
    documentUrl: text(),
    /** GUESS: מספר הקצאה, when the Tax Authority requires one. */
    allocationNumber: text(),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
    issuedAt: timestamptz(),
  },
  (t) => [
    // One document for the sale, and at most one that cancels it.
    uniqueIndex("tax_documents_one_per_order")
      .on(t.orderId)
      .where(sql`${t.creditedDocumentId} is null`),
    uniqueIndex("tax_documents_one_credit_per_document").on(t.creditedDocumentId),
    index("tax_documents_order_id_idx").on(t.orderId),
    index("tax_documents_pending_idx")
      .on(t.nextAttemptAt)
      .where(sql`${t.status} = 'pending'`),
    check(
      "tax_documents_kind_valid",
      sql`${t.kind} in ('tax_invoice_receipt', 'receipt', 'credit_invoice')`,
    ),
    check("tax_documents_status_valid", sql`${t.status} in ('pending', 'issued')`),
    check(
      "tax_documents_credit_invoice_has_document",
      sql`${t.kind} <> 'credit_invoice' or ${t.creditedDocumentId} is not null`,
    ),
    check(
      "tax_documents_issued_has_details",
      sql`${t.status} <> 'issued' or num_nulls(${t.providerDocumentId}, ${t.issuedAt}) = 0`,
    ),
  ],
);
