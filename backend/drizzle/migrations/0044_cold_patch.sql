ALTER TABLE "disputes" ADD COLUMN "dispute_type" text DEFAULT 'mid_transaction' NOT NULL;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "updated_at" timestamp DEFAULT now() NOT NULL;