CREATE TABLE "transaction_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"transaction_id" uuid NOT NULL,
	"event" text NOT NULL,
	"actor" text NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "transaction_events" ADD CONSTRAINT "transaction_events_transaction_id_transactions_id_fk" FOREIGN KEY ("transaction_id") REFERENCES "public"."transactions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" DROP COLUMN "fulfilment_selected_at";--> statement-breakpoint
ALTER TABLE "transactions" DROP COLUMN "payment_sent_at";--> statement-breakpoint
ALTER TABLE "transactions" DROP COLUMN "payment_confirmed_at";--> statement-breakpoint
ALTER TABLE "transactions" DROP COLUMN "tracking_updated_at";--> statement-breakpoint
ALTER TABLE "transactions" DROP COLUMN "meetup_proposed_at";