CREATE TABLE "restore_chunks" (
	"restore_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"data" "bytea" NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "restore_chunks_restore_id_position_pk" PRIMARY KEY("restore_id","position")
);
