ALTER TABLE "transactions" ADD COLUMN "fulfilment_method" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "fulfilment_selected_at" timestamp;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "payment_status" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "tracking_carrier" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "tracking_number" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "shipped_at" timestamp;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "delivered_at" timestamp;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "meetup_proposal" jsonb;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "meetup_details" jsonb;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "verified_at" timestamp;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "completed_at" timestamp;