-- Add starting_price to auctions table.
-- Session table changes removed — those columns already exist (created by Better Auth).
ALTER TABLE "auctions" ADD COLUMN "starting_price" integer DEFAULT 0 NOT NULL;
