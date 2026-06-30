CREATE TABLE "dealer_inventory" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dealer_id" text NOT NULL,
	"brand" text NOT NULL,
	"model" text NOT NULL,
	"reference" text DEFAULT '' NOT NULL,
	"serial" text DEFAULT '' NOT NULL,
	"year" text DEFAULT '' NOT NULL,
	"condition" text NOT NULL,
	"has_box" boolean DEFAULT false NOT NULL,
	"has_papers" boolean DEFAULT false NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"asking_price" integer,
	"photos" jsonb NOT NULL,
	"status" text DEFAULT 'available' NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "dealer_inventory" ADD CONSTRAINT "dealer_inventory_dealer_id_user_id_fk" FOREIGN KEY ("dealer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dealer_inventory_dealer_status_idx" ON "dealer_inventory" USING btree ("dealer_id","status");