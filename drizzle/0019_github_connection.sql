CREATE TABLE "github_connection" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"token" text NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "github_connection_one_row" CHECK ("github_connection"."id" = 1),
	CONSTRAINT "github_connection_not_empty" CHECK ("github_connection"."token" <> '')
);
