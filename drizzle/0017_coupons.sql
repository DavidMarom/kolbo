CREATE TABLE "coupons" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"discount_percent" integer,
	"discount_amount" integer,
	"last_day" date,
	"max_uses" integer,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "coupons_code_unique" UNIQUE("code"),
	CONSTRAINT "coupons_one_discount" CHECK (num_nonnulls("coupons"."discount_percent", "coupons"."discount_amount") = 1),
	CONSTRAINT "coupons_discount_percent_valid" CHECK ("coupons"."discount_percent" between 1 and 100),
	CONSTRAINT "coupons_discount_amount_positive" CHECK ("coupons"."discount_amount" > 0),
	CONSTRAINT "coupons_max_uses_positive" CHECK ("coupons"."max_uses" > 0)
);
--> statement-breakpoint
ALTER TABLE "orders" DROP CONSTRAINT "orders_totals_add_up";--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "coupon_id" uuid;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "coupon_code" text;--> statement-breakpoint
ALTER TABLE "orders" ADD COLUMN "coupon_discount" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_coupon_id_coupons_id_fk" FOREIGN KEY ("coupon_id") REFERENCES "public"."coupons"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "orders_coupon_id_idx" ON "orders" USING btree ("coupon_id");--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_coupon_discount_valid" CHECK ("orders"."coupon_discount" between 0 and "orders"."lines_total"
        and ("orders"."coupon_discount" = 0 or "orders"."coupon_code" is not null));--> statement-breakpoint
ALTER TABLE "orders" ADD CONSTRAINT "orders_totals_add_up" CHECK ("orders"."lines_total" >= 0 and "orders"."shipping_price" >= 0 and "orders"."total" = "orders"."lines_total" - "orders"."coupon_discount" + "orders"."shipping_price");