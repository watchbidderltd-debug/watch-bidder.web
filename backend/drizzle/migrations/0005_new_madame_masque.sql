ALTER TABLE "auctions" ADD COLUMN "dealer_radius_miles" integer;--> statement-breakpoint
ALTER TABLE "auctions" ADD COLUMN "seller_latitude" numeric(9, 6);--> statement-breakpoint
ALTER TABLE "auctions" ADD COLUMN "seller_longitude" numeric(9, 6);