CREATE TABLE "funnel_drafts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"brand" text DEFAULT '' NOT NULL,
	"model" text DEFAULT '' NOT NULL,
	"reference" text DEFAULT '' NOT NULL,
	"serial" text DEFAULT '' NOT NULL,
	"year" text DEFAULT '' NOT NULL,
	"condition" text DEFAULT 'Excellent' NOT NULL,
	"has_box" boolean DEFAULT false NOT NULL,
	"has_papers" boolean DEFAULT false NOT NULL,
	"description" text DEFAULT '' NOT NULL,
	"ai_valuation_min" integer DEFAULT 0 NOT NULL,
	"ai_valuation_max" integer DEFAULT 0 NOT NULL,
	"photos" jsonb NOT NULL,
	"created_at" timestamp DEFAULT now() NOT NULL,
	"expires_at" timestamp NOT NULL
);
