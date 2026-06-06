import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import { roleHome } from "@/lib/navigation";
import SellerLayoutClient from "./SellerLayoutClient";

export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  const h = await headers();
  const session = await auth.api.getSession({ headers: h });

  if (!session) {
    const next = h.get("x-pathname") ?? "";
    redirect(`/signin?next=${encodeURIComponent(next)}`);
  }
  if (session.user.role !== "seller") redirect(roleHome(session.user.role));

  return (
    <div className="min-h-screen bg-neutral-9 font-montserrat">
      <SellerLayoutClient>{children}</SellerLayoutClient>
    </div>
  );
}
