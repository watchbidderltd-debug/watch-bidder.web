ALTER TABLE "user" ADD COLUMN "stripe_customer_id" text;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "stripe_payment_method_id" text;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "stripe_card_last4" text;
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "stripe_card_brand" text;
