import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { auth } from "@/lib/auth";
import SellerNav from "@/components/layout/SellerNav";

export default async function SellerLayout({ children }: { children: React.ReactNode }) {
  const session = await auth.api.getSession({ headers: await headers() });

  if (!session) redirect("/signin");
  if (session.user.role !== "seller") redirect("/signin");

  return (
    <div className="min-h-screen bg-neutral-9 font-montserrat">
      <SellerNav />
      <main className="max-w-[1200px] mx-auto px-4 md:px-8 py-6 md:py-10">
        {children}
      </main>
    </div>
  );
}
