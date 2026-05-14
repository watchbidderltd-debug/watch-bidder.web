CREATE TABLE "dealer_notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dealer_id" text NOT NULL,
	"promo_id" uuid NOT NULL,
	"message" text NOT NULL,
	"read" boolean DEFAULT false NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "listing_fee_promotions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"discount_percent" integer NOT NULL,
	"window_start" timestamp NOT NULL,
	"window_end" timestamp NOT NULL,
	"notification_message" text NOT NULL,
	"email_enabled" boolean DEFAULT false NOT NULL,
	"notification_sent_at" timestamp,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "listing_fees" ALTER COLUMN "stripe_payment_intent_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "listing_fees" ADD COLUMN "promo_id" uuid;--> statement-breakpoint
ALTER TABLE "dealer_notifications" ADD CONSTRAINT "dealer_notifications_dealer_id_user_id_fk" FOREIGN KEY ("dealer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dealer_notifications" ADD CONSTRAINT "dealer_notifications_promo_id_listing_fee_promotions_id_fk" FOREIGN KEY ("promo_id") REFERENCES "public"."listing_fee_promotions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listing_fees" ADD CONSTRAINT "listing_fees_promo_id_listing_fee_promotions_id_fk" FOREIGN KEY ("promo_id") REFERENCES "public"."listing_fee_promotions"("id") ON DELETE set null ON UPDATE no action;