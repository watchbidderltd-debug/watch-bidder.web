ALTER TABLE "bids" ADD COLUMN "net_amount" integer NOT NULL DEFAULT 0;
UPDATE "bids" SET "net_amount" = "amount" - ROUND("amount" * 0.02::numeric)::integer;
