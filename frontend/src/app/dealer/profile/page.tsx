import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import pool from "@/lib/db";
import type { SocialLinks } from "@/lib/social";
import ProfileTabs from "./ProfileTabs";

export default async function DealerProfilePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/signin");

  const { rows } = await pool.query<{
    phone: string | null;
    postalCode: string | null;
    postalArea: string | null;
    addressFormatted: string | null;
    addressPlaceId: string | null;
    addressLatitude: string | null;
    addressLongitude: string | null;
    socialLinks: SocialLinks | null;
  }>(
    `SELECT
       phone,
       "postalCode",
       "postalArea",
       address_formatted AS "addressFormatted",
       address_place_id AS "addressPlaceId",
       address_latitude::text AS "addressLatitude",
       address_longitude::text AS "addressLongitude",
       social_links AS "socialLinks"
     FROM "user"
     WHERE id = $1
     LIMIT 1`,
    [session.user.id],
  );

  const dbUser = rows[0];
  const userForProfile = {
    ...session.user,
    phone: dbUser?.phone ?? null,
    postalCode: dbUser?.postalCode ?? null,
    postalArea: dbUser?.postalArea ?? null,
    addressFormatted: dbUser?.addressFormatted ?? null,
    addressPlaceId: dbUser?.addressPlaceId ?? null,
    addressLatitude: dbUser?.addressLatitude ?? null,
    addressLongitude: dbUser?.addressLongitude ?? null,
    socialLinks: dbUser?.socialLinks ?? null,
  };

  return (
    <div className="dealer-profile flex flex-col gap-8">
      <h1 className="text-[28px] font-semibold text-[#0F172A] leading-9.25">
        Profile
      </h1>
      <ProfileTabs user={userForProfile} />
    </div>
  );
}
