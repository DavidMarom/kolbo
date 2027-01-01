CREATE TABLE "product_add_ons" (
	"product_id" uuid NOT NULL,
	"add_on_product_id" uuid NOT NULL,
	"discount_percent" integer NOT NULL,
	"position" integer DEFAULT 0 NOT NULL,
	CONSTRAINT "product_add_ons_product_id_add_on_product_id_pk" PRIMARY KEY("product_id","add_on_product_id"),
	CONSTRAINT "product_add_ons_not_itself" CHECK ("product_add_ons"."product_id" <> "product_add_ons"."add_on_product_id"),
	CONSTRAINT "product_add_ons_discount_percent_valid" CHECK ("product_add_ons"."discount_percent" between 1 and 100)
);
--> statement-breakpoint
ALTER TABLE "order_lines" ADD COLUMN "discount" integer DEFAULT 0 NOT NULL;--> statement-breakpoint
ALTER TABLE "product_add_ons" ADD CONSTRAINT "product_add_ons_product_id_products_id_fk" FOREIGN KEY ("product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "product_add_ons" ADD CONSTRAINT "product_add_ons_add_on_product_id_products_id_fk" FOREIGN KEY ("add_on_product_id") REFERENCES "public"."products"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "product_add_ons_add_on_product_id_idx" ON "product_add_ons" USING btree ("add_on_product_id");--> statement-breakpoint
ALTER TABLE "order_lines" ADD CONSTRAINT "order_lines_discount_valid" CHECK ("order_lines"."discount" between 0 and "order_lines"."unit_price" * "order_lines"."quantity");