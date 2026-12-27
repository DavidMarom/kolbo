ALTER TABLE "products" ADD COLUMN "main_image_id" uuid;--> statement-breakpoint
ALTER TABLE "products" ADD CONSTRAINT "products_main_image_id_images_id_fk" FOREIGN KEY ("main_image_id") REFERENCES "public"."images"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "products_main_image_id_idx" ON "products" USING btree ("main_image_id");