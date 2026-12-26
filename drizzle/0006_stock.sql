-- Written by hand, to keep what the Merchant had marked. A Variant that was Out of Stock gets a stock
-- of 0. All the others get no limit, so they can be bought exactly as before.
ALTER TABLE "variants" ADD COLUMN "stock" integer;--> statement-breakpoint
UPDATE "variants" SET "stock" = 0 WHERE "out_of_stock";--> statement-breakpoint
ALTER TABLE "variants" DROP COLUMN "out_of_stock";--> statement-breakpoint
ALTER TABLE "variants" ADD COLUMN "out_of_stock" boolean GENERATED ALWAYS AS (coalesce(stock = 0, false)) STORED NOT NULL;--> statement-breakpoint
ALTER TABLE "variants" ADD CONSTRAINT "variants_stock_not_negative" CHECK ("variants"."stock" >= 0);--> statement-breakpoint
ALTER TABLE "order_lines" ADD COLUMN "missing_quantity" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_missing_quantity_valid" CHECK ("order_lines"."missing_quantity" between 0 and "order_lines"."quantity");
