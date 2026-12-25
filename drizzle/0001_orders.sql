CREATE TABLE "order_lines" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"variant_id" uuid,
	"product_name" text NOT NULL,
	"options" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"unit_price" integer NOT NULL,
	"quantity" integer NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "order_lines_order_id_variant_id_unique" UNIQUE("order_id","variant_id"),
	CONSTRAINT "order_lines_unit_price_not_negative" CHECK ("order_lines"."unit_price" >= 0),
	CONSTRAINT "order_lines_quantity_positive" CHECK ("order_lines"."quantity" > 0)
);
--> statement-breakpoint
CREATE TABLE "orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_number" integer GENERATED ALWAYS AS IDENTITY (sequence name "orders_order_number_seq" INCREMENT BY 1 MINVALUE 1 MAXVALUE 2147483647 START WITH 1001 CACHE 1),
	"status" text DEFAULT 'pending_payment' NOT NULL,
	"cancellation_reason" text,
	"customer_name" text,
	"customer_phone" text,
	"customer_email" text,
	"customer_tax_id" text,
	"delivery_city" text,
	"delivery_street" text,
	"delivery_details" text,
	"delivery_postal_code" text,
	"note" text,
	"shipping_method_id" uuid,
	"shipping_method_name" text NOT NULL,
	"is_self_pickup" boolean NOT NULL,
	"lines_total" integer NOT NULL,
	"shipping_price" integer NOT NULL,
	"total" integer NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"paid_at" timestamp with time zone,
	"fulfilled_at" timestamp with time zone,
	"cancelled_at" timestamp with time zone,
	"anonymized_at" timestamp with time zone,
	CONSTRAINT "orders_order_number_unique" UNIQUE("order_number"),
	CONSTRAINT "orders_status_valid" CHECK ("orders"."status" in ('pending_payment', 'paid', 'fulfilled', 'cancelled')),
	CONSTRAINT "orders_cancellation_reason_valid" CHECK ("orders"."cancellation_reason" in ('abandoned', 'merchant')),
	CONSTRAINT "orders_status_matches_timestamps" CHECK (case "orders"."status"
        when 'pending_payment' then num_nonnulls("orders"."paid_at", "orders"."fulfilled_at", "orders"."cancelled_at") = 0
        when 'paid' then "orders"."paid_at" is not null and num_nonnulls("orders"."fulfilled_at", "orders"."cancelled_at") = 0
        when 'fulfilled' then "orders"."paid_at" is not null and "orders"."fulfilled_at" is not null and "orders"."cancelled_at" is null
        else "orders"."cancelled_at" is not null
      end),
	CONSTRAINT "orders_cancellation_reason_only_when_cancelled" CHECK (("orders"."status" = 'cancelled') = ("orders"."cancellation_reason" is not null)),
	CONSTRAINT "orders_abandoned_never_paid" CHECK ("orders"."cancellation_reason" is distinct from 'abandoned' or "orders"."paid_at" is null),
	CONSTRAINT "orders_customer_details_present_or_anonymized" CHECK (case when "orders"."anonymized_at" is null
        then num_nulls("orders"."customer_name", "orders"."customer_phone", "orders"."customer_email") = 0
          and ("orders"."is_self_pickup" or num_nulls("orders"."delivery_city", "orders"."delivery_street") = 0)
        else num_nonnulls("orders"."customer_name", "orders"."customer_phone", "orders"."customer_email", "orders"."customer_tax_id", "orders"."delivery_city", "orders"."delivery_street", "orders"."delivery_details", "orders"."delivery_postal_code", "orders"."note") = 0
      end),
	CONSTRAINT "orders_totals_add_up" CHECK ("orders"."lines_total" >= 0 and "orders"."shipping_price" >= 0 and "orders"."total" = "orders"."lines_total" + "orders"."shipping_price")
);
--> statement-breakpoint
CREATE TABLE "shipping_methods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"price" integer NOT NULL,
	"free_above" integer,
	"is_self_pickup" boolean DEFAULT false NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "shipping_methods_price_not_negative" CHECK ("shipping_methods"."price" >= 0),
	CONSTRAINT "shipping_methods_free_above_not_negative" CHECK ("shipping_methods"."free_above" >= 0)
);
--> statement-breakpoint
CREATE TABLE "payments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"amount" integer NOT NULL,
	"installments" integer DEFAULT 1 NOT NULL,
	"reversed_payment_id" uuid,
	"payment_method" text,
	"card_last4" text,
	"provider_terminal" text,
	"provider_transaction_id" text,
	"provider_index" text,
	"authorization_number" text,
	"provider_response" jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "payments_kind_valid" CHECK ("payments"."kind" in ('charge', 'refund', 'void')),
	CONSTRAINT "payments_status_valid" CHECK ("payments"."status" in ('pending', 'succeeded', 'failed')),
	CONSTRAINT "payments_reversal_has_charge" CHECK (("payments"."kind" <> 'charge') = ("payments"."reversed_payment_id" is not null)),
	CONSTRAINT "payments_transaction_has_terminal" CHECK ("payments"."provider_transaction_id" is null or "payments"."provider_terminal" is not null),
	CONSTRAINT "payments_card_last4_valid" CHECK ("payments"."card_last4" ~ '^[0-9]{4}$'),
	CONSTRAINT "payments_amount_positive" CHECK ("payments"."amount" > 0),
	CONSTRAINT "payments_installments_positive" CHECK ("payments"."installments" >= 1)
);
--> statement-breakpoint
CREATE TABLE "tax_documents" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"order_id" uuid NOT NULL,
	"kind" text NOT NULL,
	"status" text DEFAULT 'pending' NOT NULL,
	"cancels_document_id" uuid,
	"failed_attempts" integer DEFAULT 0 NOT NULL,
	"last_error" text,
	"next_attempt_at" timestamp with time zone,
	"provider_document_id" text,
	"document_number" text,
	"document_url" text,
	"allocation_number" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"issued_at" timestamp with time zone,
	CONSTRAINT "tax_documents_provider_document_id_unique" UNIQUE("provider_document_id"),
	CONSTRAINT "tax_documents_kind_valid" CHECK ("tax_documents"."kind" in ('tax_invoice_receipt', 'receipt', 'credit_invoice', 'negative_receipt')),
	CONSTRAINT "tax_documents_status_valid" CHECK ("tax_documents"."status" in ('pending', 'issued')),
	CONSTRAINT "tax_documents_cancellation_has_document" CHECK (("tax_documents"."kind" in ('credit_invoice', 'negative_receipt')) = ("tax_documents"."cancels_document_id" is not null)),
	CONSTRAINT "tax_documents_issued_has_details" CHECK ("tax_documents"."status" <> 'issued' or num_nulls("tax_documents"."provider_document_id", "tax_documents"."issued_at") = 0)
);
--> statement-breakpoint
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_variant_id_variants_id_fk" FOREIGN KEY ("variant_id") REFERENCES "public"."variants"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_shipping_method_id_shipping_methods_id_fk" FOREIGN KEY ("shipping_method_id") REFERENCES "public"."shipping_methods"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "payments" ADD CONSTRAINT "payments_reversed_payment_id_payments_id_fk" FOREIGN KEY ("reversed_payment_id") REFERENCES "public"."payments"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_documents" ADD CONSTRAINT "tax_documents_order_id_orders_id_fk" FOREIGN KEY ("order_id") REFERENCES "public"."orders"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tax_documents" ADD CONSTRAINT "tax_documents_cancels_document_id_tax_documents_id_fk" FOREIGN KEY ("cancels_document_id") REFERENCES "public"."tax_documents"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "order_lines_variant_id_idx" ON "order_lines" USING btree ("variant_id");--> statement-breakpoint
CREATE INDEX "orders_status_created_at_idx" ON "orders" USING btree ("status","created_at");--> statement-breakpoint
CREATE INDEX "payments_order_id_idx" ON "payments" USING btree ("order_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_provider_transaction_id_unique" ON "payments" USING btree ("provider_terminal","kind","provider_transaction_id");--> statement-breakpoint
CREATE UNIQUE INDEX "payments_one_reversal_per_charge" ON "payments" USING btree ("reversed_payment_id") WHERE "payments"."status" <> 'failed';--> statement-breakpoint
CREATE UNIQUE INDEX "tax_documents_one_per_order" ON "tax_documents" USING btree ("order_id") WHERE "tax_documents"."cancels_document_id" is null;--> statement-breakpoint
CREATE UNIQUE INDEX "tax_documents_one_cancellation_per_kind" ON "tax_documents" USING btree ("cancels_document_id","kind");--> statement-breakpoint
CREATE INDEX "tax_documents_order_id_idx" ON "tax_documents" USING btree ("order_id");--> statement-breakpoint
CREATE INDEX "tax_documents_pending_idx" ON "tax_documents" USING btree ("next_attempt_at") WHERE "tax_documents"."status" = 'pending';