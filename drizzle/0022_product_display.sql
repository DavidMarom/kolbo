ALTER TABLE "store_settings" ADD COLUMN "product_columns" integer;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "product_image_shape" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "product_corners" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_product_columns_valid" CHECK ("store_settings"."product_columns" between 2 and 6);--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_product_image_shape_valid" CHECK ("store_settings"."product_image_shape" in ('square', 'portrait', 'landscape'));--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_product_corners_valid" CHECK ("store_settings"."product_corners" in ('straight', 'rounded'));