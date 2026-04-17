CREATE TABLE "onspd_meta" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"release" varchar(10),
	"imported_at" timestamp,
	"row_count" integer,
	"last_run_at" timestamp,
	"last_run_status" varchar(10),
	"last_run_error" text
);
--> statement-breakpoint
CREATE TABLE "uk_postcodes" (
	"postcode" varchar(8) PRIMARY KEY NOT NULL,
	"postcode_display" varchar(8) NOT NULL,
	"latitude" numeric(9, 6) NOT NULL,
	"longitude" numeric(9, 6) NOT NULL,
	"status" varchar(12) DEFAULT 'live' NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "name" text DEFAULT '' NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "phone" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "postalCode" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN IF NOT EXISTS "postalArea" text;