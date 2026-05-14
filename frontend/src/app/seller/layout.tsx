import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import SellerLayoutClient from "./SellerLayoutClient";

export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) redirect("/signin");
  if (session.user.role !== "seller") redirect("/signin");

  return (
    <div className="min-h-screen bg-neutral-9 font-montserrat">
      <SellerLayoutClient>{children}</SellerLayoutClient>
    </div>
  );
}
