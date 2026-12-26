ALTER TABLE "store_settings" ADD COLUMN "support_phone" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "support_email" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "terms" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_support_phone_not_empty" CHECK ("store_settings"."support_phone" <> '');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_support_email_not_empty" CHECK ("store_settings"."support_email" <> '');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_terms_not_empty" CHECK ("store_settings"."terms" <> '');