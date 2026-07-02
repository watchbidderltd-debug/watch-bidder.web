CREATE TABLE "dealer_recent_views" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dealer_id" text NOT NULL,
	"item_type" text NOT NULL,
	"item_id" uuid NOT NULL,
	"viewed_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "dealer_recent_views_dealer_item_uniq" UNIQUE("dealer_id","item_type","item_id")
);
--> statement-breakpoint
ALTER TABLE "dealer_recent_views" ADD CONSTRAINT "dealer_recent_views_dealer_id_user_id_fk" FOREIGN KEY ("dealer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dealer_recent_views_dealer_viewed_idx" ON "dealer_recent_views" USING btree ("dealer_id","viewed_at");