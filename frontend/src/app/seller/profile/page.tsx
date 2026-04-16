import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { redirect } from "next/navigation";
import ProfileTabs from "./ProfileTabs";

export default async function ProfilePage() {
  const session = await auth.api.getSession({ headers: await headers() });
  if (!session) redirect("/signin");

  return (
    <div className="seller-profile flex flex-col gap-8">
      <h1 className="text-[28px] font-semibold text-[#0F172A] leading-[37px]">
        Profile
      </h1>
      <ProfileTabs user={session.user} />
    </div>
  );
}
