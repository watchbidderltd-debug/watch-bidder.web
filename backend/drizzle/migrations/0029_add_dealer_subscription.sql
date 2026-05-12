ALTER TABLE "user" ADD COLUMN "subscription_status" text;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "stripe_subscription_id" text;
