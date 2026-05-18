ALTER TABLE "disputes" ADD COLUMN "status" text DEFAULT 'open' NOT NULL;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "claimed_by" text;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "claimed_at" timestamp;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "internal_notes" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "resolved_at" timestamp;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "resolution_outcome" text;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "resolution_note" text;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "resolved_by" text;--> statement-breakpoint
ALTER TABLE "disputes" ADD COLUMN "resolution_price" integer;