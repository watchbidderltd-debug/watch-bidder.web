"use client";

import SellerNav from "@/components/layout/SellerNav";
import { SocketProvider } from "@/context/SocketContext";

export default function SellerLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SocketProvider>
      <SellerNav />
      <main className="max-w-[1200px] mx-auto px-4 md:px-8 py-6 md:py-10">
        {children}
      </main>
    </SocketProvider>
  );
}
