ALTER TABLE "dealer_notifications" RENAME TO "notifications";--> statement-breakpoint
ALTER TABLE "notifications" RENAME COLUMN "dealer_id" TO "user_id";--> statement-breakpoint
ALTER TABLE "notifications" DROP CONSTRAINT "dealer_notifications_dealer_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;