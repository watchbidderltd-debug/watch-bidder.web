-- Create auctions table only.
-- "user" and "session" tables already exist (created by Better Auth).
CREATE TABLE "auctions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"seller_id" text NOT NULL,
	"brand" text NOT NULL,
	"model" text NOT NULL,
	"reference" text DEFAULT '' NOT NULL,
	"serial" text DEFAULT '' NOT NULL,
	"year" text DEFAULT '' NOT NULL,
	"condition" text NOT NULL,
	"has_box" boolean DEFAULT false NOT NULL,
	"has_papers" boolean DEFAULT false NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"ai_valuation_min" integer NOT NULL,
	"ai_valuation_max" integer NOT NULL,
	"duration" text NOT NULL,
	"custom_days" integer DEFAULT 0 NOT NULL,
	"ends_at" timestamp NOT NULL,
	"fulfilment_ship" boolean DEFAULT false NOT NULL,
	"fulfilment_meetup" boolean DEFAULT false NOT NULL,
	"photos" jsonb NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "auctions" ADD CONSTRAINT "auctions_seller_id_user_id_fk" FOREIGN KEY ("seller_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;
