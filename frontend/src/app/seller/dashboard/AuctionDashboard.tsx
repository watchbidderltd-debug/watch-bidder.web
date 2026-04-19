"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSession } from "@/lib/auth-client";
import { Plus, Gavel, LayoutGrid, Clock, Watch } from "lucide-react";

interface Auction {
  id: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  condition: string;
  endsAt: string;
  createdAt: string;
  photos: string[];
  aiValuationMin: number;
  aiValuationMax: number;
  status: string;
}

function formatTimeRemaining(endsAt: string) {
  const diff = new Date(endsAt).getTime() - Date.now();
  if (diff <= 0) return "00d 00h 00m";
  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  return `${String(d).padStart(2, "0")}d ${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m`;
}

function getStatus(endsAt: string) {
  const diff = new Date(endsAt).getTime() - Date.now();
  if (diff <= 0) return { label: "Ended", statusColor: "text-neutral-5", dotColor: "bg-neutral-5" };
  if (diff <= 2 * 60 * 60 * 1000) return { label: "Ending Soon", statusColor: "text-accent-orange", dotColor: "bg-accent-orange" };
  return { label: "LIVE", statusColor: "text-success", dotColor: "bg-success" };
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function FeaturedCard({ auction }: { auction: Auction }) {
  const now = useNow();
  const status = getStatus(auction.endsAt);
  const timeProgress = Math.min(
    Math.max(
      ((new Date(auction.endsAt).getTime() - now) /
        (new Date(auction.endsAt).getTime() - new Date(auction.createdAt).getTime())) *
        100,
      0,
    ),
    100,
  );
  const photo = auction.photos[0];

  return (
    <Link
      href={`/seller/listings/${auction.id}`}
      className="bg-white border border-neutral-8 p-4 md:p-6 flex flex-col md:flex-row gap-4 md:gap-6 hover:border-primary/30 hover:shadow-sm transition-all block"
    >
      {/* Watch image */}
      <div className="relative w-full md:w-50 h-45 bg-neutral-9 shrink-0 flex items-center justify-center rounded overflow-hidden">
        {photo ? (
          <Image src={photo} alt={`${auction.brand} ${auction.model}`} fill className="object-contain" />
        ) : (
          <Watch className="w-16 h-16 text-neutral-6" />
        )}
      </div>

      {/* Details */}
      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-lg md:text-xl font-bold text-black">
            {auction.brand} {auction.model}
          </h3>
          <span className={`flex items-center gap-1.5 text-xs font-semibold shrink-0 ml-3 ${status.statusColor}`}>
            <span className={`w-2 h-2 rounded-full ${status.dotColor}`} />
            {status.label}
          </span>
        </div>

        <div className="flex gap-6 md:gap-8 mb-5">
          {auction.serial && (
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider font-semibold">Serial</p>
              <p className="text-sm font-bold text-black mt-0.5">{auction.serial}</p>
            </div>
          )}
          <div>
            <p className="text-[11px] text-neutral-5 uppercase tracking-wider font-semibold">Condition</p>
            <p className="text-sm font-bold text-black mt-0.5">{auction.condition}</p>
          </div>
          {auction.reference && (
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider font-semibold">Reference</p>
              <p className="text-sm font-bold text-black mt-0.5">{auction.reference}</p>
            </div>
          )}
        </div>

        {/* Time bar */}
        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-accent-orange">Time Remaining</span>
            <span className="text-sm font-bold text-black">{formatTimeRemaining(auction.endsAt)}</span>
          </div>
          <div className="h-1.5 bg-neutral-8 rounded-full overflow-hidden">
            <div
              className="h-full bg-accent-orange rounded-full transition-all"
              style={{ width: `${timeProgress}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-xs text-neutral-5">
            Est. value:{" "}
            <span className="font-semibold text-black">
              £{auction.aiValuationMin.toLocaleString()}–£{auction.aiValuationMax.toLocaleString()}
            </span>
          </p>
          <span className="text-xs font-semibold text-primary">View Auction →</span>
        </div>
      </div>
    </Link>
  );
}

function SecondaryCard({ auction }: { auction: Auction }) {
  useNow();
  const status = getStatus(auction.endsAt);
  const photo = auction.photos[0];

  return (
    <Link
      href={`/seller/listings/${auction.id}`}
      className="bg-white border border-neutral-8 p-5 hover:border-primary/30 hover:shadow-sm transition-all block group"
    >
      <div className="relative w-full h-35 bg-neutral-9 flex items-center justify-center rounded mb-4 overflow-hidden">
        {photo ? (
          <Image src={photo} alt={`${auction.brand} ${auction.model}`} fill className="object-contain" />
        ) : (
          <Watch className="w-10 h-10 text-neutral-5 group-hover:text-primary/40 transition-colors" />
        )}
      </div>

      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-black truncate">
            {auction.brand} {auction.model}
          </p>
          {auction.serial && (
            <p className="text-xs text-neutral-5 mt-0.5">Serial: {auction.serial}</p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`w-1.5 h-1.5 rounded-full ${status.dotColor}`} />
          <span className={`text-[11px] font-semibold ${status.statusColor}`}>{status.label}</span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-neutral-8">
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-accent-orange shrink-0" />
          <span className="text-xs font-semibold text-accent-orange whitespace-nowrap">
            {formatTimeRemaining(auction.endsAt)}
          </span>
        </div>
        <span className="text-xs font-semibold text-neutral-5 uppercase tracking-wide">
          {auction.condition}
        </span>
      </div>
    </Link>
  );
}

export default function AuctionDashboard({ auctions }: { auctions: Auction[] }) {
  const { data: session } = useSession();
  const userName = session?.user?.name?.split(" ")[0] || "Seller";
  const live = auctions.filter((a) => a.status === "active");
  const featured = live[0];
  const secondary = live.slice(1);

  return (
    <>
      {/* Welcome */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-8 md:mb-10">
        <div>
          <h1 className="text-2xl md:text-[33px] font-semibold text-black leading-tight">
            Welcome back, {userName}
          </h1>
          <p className="text-sm md:text-base text-neutral-4 mt-1">
            Oversee your collection of horological masterpieces.
          </p>
        </div>
        <Link
          href="/seller/listings/new"
          className="inline-flex items-center gap-2 bg-primary text-white text-sm font-semibold px-5 py-2.5 hover:bg-primary/90 transition-colors shrink-0 w-fit"
        >
          <Plus className="w-4 h-4" />
          Add New Listing
        </Link>
      </div>

      {/* Featured */}
      <div className="mb-8 md:mb-10">
        <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
          <Gavel className="w-4 h-4 text-neutral-4" />
          <h2 className="text-sm font-semibold text-black">Live Auction</h2>
        </div>
        <FeaturedCard auction={featured} />
      </div>

      {/* Secondary */}
      {secondary.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
            <LayoutGrid className="w-4 h-4 text-neutral-4" />
            <h2 className="text-sm font-semibold text-black">Other Active Auctions</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {secondary.map((a) => (
              <SecondaryCard key={a.id} auction={a} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
