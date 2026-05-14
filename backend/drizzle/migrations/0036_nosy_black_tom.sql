ALTER TABLE "dealer_notifications" DROP CONSTRAINT "dealer_notifications_promo_id_listing_fee_promotions_id_fk";
--> statement-breakpoint
ALTER TABLE "dealer_notifications" ALTER COLUMN "type" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "dealer_notifications" DROP COLUMN "promo_id";