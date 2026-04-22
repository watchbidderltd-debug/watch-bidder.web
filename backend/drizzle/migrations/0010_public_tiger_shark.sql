ALTER TABLE "dealer_applications" DROP CONSTRAINT "dealer_applications_user_id_user_id_fk";
--> statement-breakpoint
ALTER TABLE "dealer_applications" ADD CONSTRAINT "dealer_applications_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;
