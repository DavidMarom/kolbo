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

// Based on the Tranzila and Green Invoice docs, before either was integrated. Fields marked GUESS
// depend on questions the docs don't answer. Statuses and kinds are text with a check, not
// Postgres enums, so that changing them is a one-line migration.

export const paymentKinds = ["charge", "refund", "void"] as const;
export const paymentStatuses = ["pending", "succeeded", "failed"] as const;

/**
 * One attempt to charge an Order through the Payment Clearing Provider, or to reverse a charge.
 * Tranzila reverses in two ways: a refund (credit) is a new transaction, and a void (cancel)
 * calls off the original one. An Order can have several failed charges before one succeeds. The
 * Order's own status decides if it's Paid.
 *
 * Never store a card number, expiry date or card token here.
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
    /** For a refund or a void, the charge it reverses. */
    reversedPaymentId: uuid().references((): AnyPgColumn => payments.id),
    /** Such as card or Bit. A Bit charge is refunded through a different Tranzila endpoint. */
    paymentMethod: text(),
    cardLast4: text(),

    /** The Tranzila terminal (מסוף) that handled the transaction. */
    providerTerminal: text(),
    /**
     * What Tranzila's API finds the transaction by, which is its index and not the transaction_id of
     * the notification. GUESS: it's unique per terminal and kind, so a notification that Tranzila
     * resends is refused instead of being recorded twice.
     */
    providerTransactionId: text(),
    /** Tranzila's index. A refund probably has to send it as reference_txn_id. */
    providerIndex: text(),
    /** Tranzila's ConfirmationCode. A refund or a void of the charge has to send it. */
    authorizationNumber: text(),
    /** What the provider said about it, for support. Clear it when the Order is Anonymized. */
    providerResponse: jsonb(),
    createdAt: createdAt(),
    updatedAt: updatedAt(),
    completedAt: timestamptz(),
  },
  (t) => [
    index("payments_order_id_idx").on(t.orderId),
    uniqueIndex("payments_provider_transaction_id_unique").on(
      t.providerTerminal,
      t.kind,
      t.providerTransactionId,
    ),
    // A charge is reversed in full and only once. A failed attempt can be repeated.
    uniqueIndex("payments_one_reversal_per_charge")
      .on(t.reversedPaymentId)
      .where(sql`${t.status} <> 'failed'`),
    check("payments_kind_valid", sql`${t.kind} in ('charge', 'refund', 'void')`),
    check("payments_status_valid", sql`${t.status} in ('pending', 'succeeded', 'failed')`),
    check(
      "payments_reversal_has_charge",
      sql`(${t.kind} <> 'charge') = (${t.reversedPaymentId} is not null)`,
    ),
    check(
      "payments_transaction_has_terminal",
      sql`${t.providerTransactionId} is null or ${t.providerTerminal} is not null`,
    ),
    check("payments_card_last4_valid", sql`${t.cardLast4} ~ '^[0-9]{4}$'`),
    check("payments_amount_positive", sql`${t.amount} > 0`),
    check("payments_installments_positive", sql`${t.installments} >= 1`),
  ],
);

/**
 * A licensed dealer cancels a tax invoice/receipt with a credit invoice and a negative receipt. An
 * exempt dealer cancels a receipt with a negative receipt only. GUESS: how Green Invoice creates a
 * negative receipt through its API is not documented.
 */
export const taxDocumentKinds = [
  "tax_invoice_receipt",
  "receipt",
  "credit_invoice",
  "negative_receipt",
] as const;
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
    cancelsDocumentId: uuid().references((): AnyPgColumn => taxDocuments.id),

    failedAttempts: integer().notNull().default(0),
    lastError: text(),
    nextAttemptAt: timestamptz(),

    providerDocumentId: text().unique("tax_documents_provider_document_id_unique"),
    documentNumber: text(),
    documentUrl: text(),
    /** מספר הקצאה, when one is required. It arrives after the document is issued. */
    allocationNumber: text(),

    createdAt: createdAt(),
    updatedAt: updatedAt(),
    issuedAt: timestamptz(),
  },
  (t) => [
    // One document for the sale, and at most one of each kind that cancels it.
    uniqueIndex("tax_documents_one_per_order")
      .on(t.orderId)
      .where(sql`${t.cancelsDocumentId} is null`),
    uniqueIndex("tax_documents_one_cancellation_per_kind").on(t.cancelsDocumentId, t.kind),
    index("tax_documents_order_id_idx").on(t.orderId),
    index("tax_documents_pending_idx")
      .on(t.nextAttemptAt)
      .where(sql`${t.status} = 'pending'`),
    check(
      "tax_documents_kind_valid",
      sql`${t.kind} in ('tax_invoice_receipt', 'receipt', 'credit_invoice', 'negative_receipt')`,
    ),
    check("tax_documents_status_valid", sql`${t.status} in ('pending', 'issued')`),
    check(
      "tax_documents_cancellation_has_document",
      sql`(${t.kind} in ('credit_invoice', 'negative_receipt')) = (${t.cancelsDocumentId} is not null)`,
    ),
    check(
      "tax_documents_issued_has_details",
      sql`${t.status} <> 'issued' or num_nulls(${t.providerDocumentId}, ${t.issuedAt}) = 0`,
    ),
  ],
);
