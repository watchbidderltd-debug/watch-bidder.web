ALTER TABLE "transactions" ADD COLUMN "verification_timer_paused_at" timestamp;
ALTER TABLE "transactions" ADD COLUMN "verification_timer_paused_ms" integer NOT NULL DEFAULT 0;
