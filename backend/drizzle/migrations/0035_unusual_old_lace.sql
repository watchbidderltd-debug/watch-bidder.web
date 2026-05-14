ALTER TABLE "dealer_notifications" ADD COLUMN "type" text DEFAULT 'promo_discount' NOT NULL;--> statement-breakpoint
ALTER TABLE "dealer_notifications" ADD COLUMN "metadata" jsonb;