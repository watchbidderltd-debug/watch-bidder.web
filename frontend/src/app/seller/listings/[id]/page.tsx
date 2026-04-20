"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { notFound } from "next/navigation";
import api from "@/lib/api";
import AuctionDetail from "./AuctionDetail";

interface Auction {
  id: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  hasBox: boolean;
  hasPapers: boolean;
  description: string;
  aiValuationMin: number;
  aiValuationMax: number;
  endsAt: string;
  createdAt: string;
  photos: string[];
  status: string;
  fulfilmentShip: boolean;
  fulfilmentMeetup: boolean;
  dealerRadiusMiles: number | null;
}

export default function AuctionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [auction, setAuction] = useState<Auction | null>(null);
  const [notFound404, setNotFound404] = useState(false);

  useEffect(() => {
    api
      .get<Auction>(`/auctions/${id}`)
      .then((res) => setAuction(res.data))
      .catch((err) => {
        if (err?.response?.status === 404) setNotFound404(true);
      });
  }, [id]);

  if (notFound404) notFound();
  if (!auction) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <AuctionDetail auction={auction} />;
}
