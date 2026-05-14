"use client";

import DealerNav from "@/components/layout/DealerNav";
import { SocketProvider } from "@/context/SocketContext";

export default function DealerLayoutClient({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <SocketProvider withNotifications>
      <DealerNav />
      <main className="max-w-300 mx-auto px-4 md:px-8 py-6 md:py-10">
        {children}
      </main>
    </SocketProvider>
  );
}
