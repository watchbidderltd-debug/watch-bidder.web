ALTER TABLE "user" ADD COLUMN "free_access_enabled" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "free_access_note" text;