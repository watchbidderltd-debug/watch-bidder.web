CREATE TABLE "dealer_suspensions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"dealer_id" text NOT NULL,
	"admin_id" text NOT NULL,
	"suspended_at" timestamp DEFAULT now() NOT NULL,
	"suspension_deadline_at" timestamp NOT NULL,
	"lifted_at" timestamp
);
--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "suspended_at" timestamp;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "suspension_deadline_at" timestamp;--> statement-breakpoint
ALTER TABLE "dealer_suspensions" ADD CONSTRAINT "dealer_suspensions_dealer_id_user_id_fk" FOREIGN KEY ("dealer_id") REFERENCES "public"."user"("id") ON DELETE no action ON UPDATE no action;