CREATE TABLE "auction_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"auction_id" uuid NOT NULL,
	"event" text NOT NULL,
	"actor" text NOT NULL,
	"description" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dealer_suspensions" RENAME TO "user_suspensions";--> statement-breakpoint
ALTER TABLE "user_suspensions" RENAME COLUMN "dealer_id" TO "user_id";--> statement-breakpoint
ALTER TABLE "user_suspensions" DROP CONSTRAINT "dealer_suspensions_dealer_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "auctions" ADD COLUMN "cancellation_reason" text;--> statement-breakpoint
ALTER TABLE "bids" ADD COLUMN "cancellation_reason" text;--> statement-breakpoint
ALTER TABLE "user_suspensions" ADD COLUMN "outcome" text;--> statement-breakpoint
ALTER TABLE "transactions" ADD COLUMN "cancellation_reason" text;--> statement-breakpoint
ALTER TABLE "auction_events" ADD CONSTRAINT "auction_events_auction_id_auctions_id_fk" FOREIGN KEY ("auction_id") REFERENCES "public"."auctions"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "user_suspensions" ADD CONSTRAINT "user_suspensions_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;