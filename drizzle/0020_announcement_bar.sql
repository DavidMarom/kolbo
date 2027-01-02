ALTER TABLE "store_settings" ADD COLUMN "announcement_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "announcement_text" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "announcement_link" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "announcement_color" text DEFAULT '#ffe066' NOT NULL;--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_announcement_text_not_empty" CHECK ("store_settings"."announcement_text" <> '');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_announcement_link_valid" CHECK ("store_settings"."announcement_link" ~* '^(/|https?://)');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_announcement_color_valid" CHECK ("store_settings"."announcement_color" ~ '^#[0-9a-f]{6}$');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_announcement_enabled_has_text" CHECK (not "store_settings"."announcement_enabled" or "store_settings"."announcement_text" is not null);