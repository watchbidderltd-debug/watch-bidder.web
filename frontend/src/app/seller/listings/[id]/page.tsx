"use client";

import { useEffect, useState } from "react";
import { useParams } from "next/navigation";
import { notFound } from "next/navigation";
import Link from "next/link";
import { AlertTriangle } from "lucide-react";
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
  expectedPrice?: number | null;
}

export default function AuctionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [auction, setAuction] = useState<Auction | null>(null);
  const [notFound404, setNotFound404] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<Auction>(`/auctions/${id}`)
      .then((res) => setAuction(res.data))
      .catch((err) => {
        const status = err?.response?.status;
        if (status === 404) {
          setNotFound404(true);
          return;
        }
        // Anything else (403, 5xx, network) must not leave the spinner running.
        setError(
          status === 403
            ? "You do not have access to this listing."
            : "Failed to load this listing. Please refresh.",
        );
      });
  }, [id]);

  if (notFound404) notFound();

  if (error) {
    return (
      <div className="text-center py-16">
        <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
          <AlertTriangle className="w-7 h-7 text-neutral-5" />
        </div>
        <p className="text-base font-semibold text-black mb-1">
          Listing unavailable
        </p>
        <p className="text-sm text-neutral-4 max-w-md mx-auto mb-4">{error}</p>
        <Link
          href="/seller/dashboard"
          className="text-sm font-semibold text-primary hover:text-primary/80"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  if (!auction) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return <AuctionDetail auction={auction} />;
}
