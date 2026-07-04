CREATE TABLE "review_contests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"review_id" uuid NOT NULL,
	"submitter_id" text NOT NULL,
	"reason" text NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"updated_at" timestamp DEFAULT now() NOT NULL,
	"status" text DEFAULT 'open' NOT NULL,
	"outcome" text,
	"claimed_by" text,
	"claimed_at" timestamp,
	"internal_notes" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"resolved_at" timestamp,
	"resolution_note" text,
	"resolved_by" text,
	CONSTRAINT "review_contests_review_uniq" UNIQUE("review_id")
);
--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "reply" text;--> statement-breakpoint
ALTER TABLE "reviews" ADD COLUMN "replied_at" timestamp;--> statement-breakpoint
ALTER TABLE "review_contests" ADD CONSTRAINT "review_contests_review_id_reviews_id_fk" FOREIGN KEY ("review_id") REFERENCES "public"."reviews"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "review_contests" ADD CONSTRAINT "review_contests_submitter_id_user_id_fk" FOREIGN KEY ("submitter_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;