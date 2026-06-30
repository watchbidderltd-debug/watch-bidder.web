CREATE TABLE "dealer_inventory_favourites" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dealer_id" text NOT NULL,
	"item_id" uuid NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "dealer_inventory_favourites_dealer_item_uniq" UNIQUE("dealer_id","item_id")
);
--> statement-breakpoint
ALTER TABLE "dealer_inventory_favourites" ADD CONSTRAINT "dealer_inventory_favourites_dealer_id_user_id_fk" FOREIGN KEY ("dealer_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dealer_inventory_favourites" ADD CONSTRAINT "dealer_inventory_favourites_item_id_dealer_inventory_id_fk" FOREIGN KEY ("item_id") REFERENCES "public"."dealer_inventory"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "dealer_inventory_favourites_dealer_idx" ON "dealer_inventory_favourites" USING btree ("dealer_id");