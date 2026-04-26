"use client";

import { useEffect, useState } from "react";
import { useParams, notFound } from "next/navigation";
import api from "@/lib/api";
import TransactionPage, { Transaction } from "@/components/transaction/TransactionPage";

export default function SellerTransactionPage() {
  const { id } = useParams<{ id: string }>();
  const [tx, setTx] = useState<Transaction | null>(null);
  const [notFound404, setNotFound404] = useState(false);

  useEffect(() => {
    api
      .get<Transaction>(`/auctions/transactions/${id}`)
      .then((res) => setTx(res.data))
      .catch((err) => {
        if (err?.response?.status === 404) setNotFound404(true);
      });
  }, [id]);

  if (notFound404) notFound();

  if (!tx) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <TransactionPage initialTx={tx} role="seller" backHref="/seller/dashboard" fetchEndpoint={`/auctions/transactions/${id}`} eventsEndpoint={`/auctions/transactions/${id}/events`} />;
}
