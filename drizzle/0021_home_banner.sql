ALTER TABLE "store_settings" ADD COLUMN "banner_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "banner_image_id" uuid;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "banner_title" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "banner_text" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "banner_button" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "banner_product_id" uuid;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "banner_category_id" uuid;--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_banner_image_id_images_id_fk" FOREIGN KEY ("banner_image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_banner_product_id_products_id_fk" FOREIGN KEY ("banner_product_id") REFERENCES "public"."products"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_banner_category_id_categories_id_fk" FOREIGN KEY ("banner_category_id") REFERENCES "public"."categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_banner_title_not_empty" CHECK ("store_settings"."banner_title" <> '');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_banner_text_not_empty" CHECK ("store_settings"."banner_text" <> '');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_banner_button_not_empty" CHECK ("store_settings"."banner_button" <> '');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_banner_enabled_has_title" CHECK (not "store_settings"."banner_enabled" or "store_settings"."banner_title" is not null);--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_banner_one_link" CHECK (num_nonnulls("store_settings"."banner_product_id", "store_settings"."banner_category_id") <= 1);