"use client";

import { useEffect, useState } from "react";
import { useParams, notFound } from "next/navigation";
import api from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import TransactionPage, { Transaction, Role } from "@/components/transaction/TransactionPage";

export default function DealerTransactionPage() {
  const { id } = useParams<{ id: string }>();
  const { data: session } = useSession();
  const [tx, setTx] = useState<Transaction | null>(null);
  const [notFound404, setNotFound404] = useState(false);

  useEffect(() => {
    api
      .get<Transaction>(`/dealer/transactions/${id}`)
      .then((res) => setTx(res.data))
      .catch((err) => {
        if (err?.response?.status === 404) setNotFound404(true);
      });
  }, [id]);

  if (notFound404) notFound();

  if (!tx || !session) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // In a dealer-to-dealer transaction both parties are dealers.
  // The posting dealer is sellerId and must see seller-role UI.
  const role: Role = tx.sellerId === session.user.id ? "seller" : "dealer";

  return (
    <TransactionPage
      initialTx={tx}
      role={role}
      backHref="/dealer/dashboard"
      fetchEndpoint={`/dealer/transactions/${id}`}
      eventsEndpoint={`/dealer/transactions/${id}/events`}
    />
  );
}
