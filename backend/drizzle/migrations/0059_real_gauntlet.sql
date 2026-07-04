CREATE TABLE "review_prompt_dismissals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"deal_id" uuid NOT NULL,
	"user_id" text NOT NULL,
	"dismissed_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "review_prompt_dismissals_deal_user_uniq" UNIQUE("deal_id","user_id")
);
--> statement-breakpoint
ALTER TABLE "review_prompt_dismissals" ADD CONSTRAINT "review_prompt_dismissals_deal_id_deals_id_fk" FOREIGN KEY ("deal_id") REFERENCES "public"."deals"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_prompt_dismissals" ADD CONSTRAINT "review_prompt_dismissals_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;