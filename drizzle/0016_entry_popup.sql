ALTER TABLE "store_settings" ADD COLUMN "popup_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "popup_title" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD COLUMN "popup_text" text;--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_popup_title_not_empty" CHECK ("store_settings"."popup_title" <> '');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_popup_text_not_empty" CHECK ("store_settings"."popup_text" <> '');--> statement-breakpoint
ALTER TABLE "store_settings" ADD CONSTRAINT "store_settings_popup_enabled_has_content" CHECK (not "store_settings"."popup_enabled" or "store_settings"."popup_title" is not null or "store_settings"."popup_text" is not null);