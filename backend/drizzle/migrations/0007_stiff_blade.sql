ALTER TABLE "user" ADD COLUMN "address_formatted" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "address_place_id" varchar(255);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "address_latitude" numeric(9, 6);--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "address_longitude" numeric(9, 6);