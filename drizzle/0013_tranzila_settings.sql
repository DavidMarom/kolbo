CREATE TABLE "tranzila_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"terminal" text NOT NULL,
	"app_key" text NOT NULL,
	"secret" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "tranzila_settings_one_row" CHECK ("tranzila_settings"."id" = 1),
	CONSTRAINT "tranzila_settings_not_empty" CHECK ("tranzila_settings"."terminal" <> '' and "tranzila_settings"."app_key" <> '' and "tranzila_settings"."secret" <> '')
);
