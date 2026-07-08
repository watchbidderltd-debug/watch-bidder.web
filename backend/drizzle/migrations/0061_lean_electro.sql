CREATE TABLE "dealer_vouches" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"voucher_id" text NOT NULL,
	"vouchee_id" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"revoked_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "dealer_vouches" ADD CONSTRAINT "dealer_vouches_voucher_id_user_id_fk" FOREIGN KEY ("voucher_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "dealer_vouches" ADD CONSTRAINT "dealer_vouches_vouchee_id_user_id_fk" FOREIGN KEY ("vouchee_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "dealer_vouches_live_uniq" ON "dealer_vouches" USING btree ("voucher_id","vouchee_id") WHERE "dealer_vouches"."revoked_at" is null;--> statement-breakpoint
CREATE INDEX "dealer_vouches_vouchee_idx" ON "dealer_vouches" USING btree ("vouchee_id");--> statement-breakpoint
CREATE INDEX "dealer_vouches_voucher_idx" ON "dealer_vouches" USING btree ("voucher_id");