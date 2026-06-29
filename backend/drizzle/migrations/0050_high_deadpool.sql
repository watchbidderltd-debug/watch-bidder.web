CREATE TABLE "transaction_tracking_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"status" text NOT NULL,
	"description" text NOT NULL,
	"occurred_at" timestamp NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "transaction_tracking_events_dedupe_uniq" UNIQUE("transaction_id","status","occurred_at")
);
--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "tracking_provider_id" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "tracking_status" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "tracking_error" text;--> statement-breakpoint
ALTER TABLE "transaction_tracking_events" ADD CONSTRAINT "transaction_tracking_events_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;