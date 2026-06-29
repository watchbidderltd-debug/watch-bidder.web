"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { useSession } from "@/lib/auth-client";
import {
  Plus,
  Gavel,
  LayoutGrid,
  Clock,
  Watch,
  Handshake,
  ChevronRight,
  RotateCcw,
} from "lucide-react";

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
  bidCount: number;
}

interface SellerTransaction {
  id: string;
  amount: number;
  status: string;
  disputeRaisedAt: string | null;
  brand: string;
  model: string;
  reference: string;
  dealerName: string;
  updatedAt: string;
}

const TX_STATUS_LABELS: Record<string, string> = {
  deal_agreed: "Deal Agreed",
  fulfilment_selected: "Fulfilment Selected",
  payment_pending: "Awaiting Payment",
  payment_confirmed: "Payment Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  verification_pending: "Awaiting Verification",
  complete: "Complete",
  pending: "Deal Agreed",
};

function getTxBadge(tx: SellerTransaction) {
  const isDisputed = tx.status === "disputed" || !!tx.disputeRaisedAt;
  if (isDisputed) {
    return {
      label: "Disputed",
      className: "text-error bg-error/10",
    };
  }
  return {
    label: TX_STATUS_LABELS[tx.status] ?? tx.status,
    className: "text-primary bg-primary/10",
  };
}

function fmt(n: number) {
  return `£${Number(n).toLocaleString()}`;
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatTimeRemaining(endsAt: string) {
  const diff = new Date(endsAt).getTime() - Date.now();
  if (diff <= 0) return "00h 00m 00s";
  const h = Math.floor(diff / (1000 * 60 * 60));
  const m = Math.floor((diff / (1000 * 60)) % 60);
  const s = Math.floor((diff / 1000) % 60);
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

function getStatus(auction: Auction) {
  const end = new Date(auction.endsAt).getTime();
  const diff = end - Date.now();
  if (diff <= 0) return { label: "Ended", statusColor: "text-neutral-5", dotColor: "bg-neutral-5" };
  // Ending soon = final 20% of the run time, so it scales to short windows.
  const total = end - new Date(auction.createdAt).getTime();
  if (diff <= total * 0.2) return { label: "Ending Soon", statusColor: "text-countdown", dotColor: "bg-countdown" };
  return { label: "LIVE", statusColor: "text-success", dotColor: "bg-success" };
}

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1_000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function FeaturedCard({ auction }: { auction: Auction }) {
  const now = useNow();
  const status = getStatus(auction);
  const timeProgress = Math.min(
    Math.max(
      ((new Date(auction.endsAt).getTime() - now) /
        (new Date(auction.endsAt).getTime() -
          new Date(auction.createdAt).getTime())) *
        100,
      0,
    ),
    100,
  );
  const photo = auction.photos[0];

  return (
    <Link
      href={`/seller/listings/${auction.id}`}
      className="bg-white border border-neutral-8 p-4 md:p-6 flex flex-col md:flex-row gap-4 md:gap-6 hover:border-primary/30 hover:shadow-sm transition-all"
    >
      <div className="relative w-full md:w-50 h-45 bg-neutral-9 shrink-0 flex items-center justify-center rounded overflow-hidden">
        {photo ? (
          <Image
            src={photo}
            alt={`${auction.brand} ${auction.model}`}
            fill
            className="object-contain"
          />
        ) : (
          <Watch className="w-16 h-16 text-neutral-6" />
        )}
      </div>

      <div className="flex-1 min-w-0">
        <div className="flex items-start justify-between mb-4">
          <h3 className="text-lg md:text-xl font-bold text-black">
            {auction.brand} {auction.model}
          </h3>
          <span
            className={`flex items-center gap-1.5 text-xs font-semibold shrink-0 ml-3 ${status.statusColor}`}
          >
            <span className={`w-2 h-2 rounded-full ${status.dotColor}`} />
            {status.label}
          </span>
        </div>

        <div className="flex gap-6 md:gap-8 mb-5">
          {auction.serial && (
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider font-semibold">
                Serial
              </p>
              <p className="text-sm font-bold text-black mt-0.5">
                {auction.serial}
              </p>
            </div>
          )}
          <div>
            <p className="text-[11px] text-neutral-5 uppercase tracking-wider font-semibold">
              Condition
            </p>
            <p className="text-sm font-bold text-black mt-0.5">
              {auction.condition}
            </p>
          </div>
          {auction.reference && (
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider font-semibold">
                Reference
              </p>
              <p className="text-sm font-bold text-black mt-0.5">
                {auction.reference}
              </p>
            </div>
          )}
        </div>

        <div className="mb-4">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-semibold text-countdown">
              Time Remaining
            </span>
            <span className="text-sm font-bold text-black">
              {formatTimeRemaining(auction.endsAt)}
            </span>
          </div>
          <div className="h-1.5 bg-neutral-8 rounded-full overflow-hidden">
            <div
              className="h-full bg-countdown rounded-full transition-all"
              style={{ width: `${timeProgress}%` }}
            />
          </div>
        </div>

        <div className="flex items-center justify-between">
          <p className="text-sm text-neutral-3">
            {auction.bidCount === 0 ? (
              <span className="text-neutral-5">No bids yet</span>
            ) : (
              <>
                <span className="font-bold text-black">{auction.bidCount}</span>
                <span className="text-neutral-5 ml-1">
                  {auction.bidCount === 1 ? "bid received" : "bids received"}
                </span>
              </>
            )}
          </p>
          <span className="text-xs font-semibold text-primary">
            View Auction →
          </span>
        </div>
      </div>
    </Link>
  );
}

function SecondaryCard({ auction }: { auction: Auction }) {
  useNow();
  const status = getStatus(auction);
  const photo = auction.photos[0];

  return (
    <Link
      href={`/seller/listings/${auction.id}`}
      className="bg-white border border-neutral-8 p-5 hover:border-primary/30 hover:shadow-sm transition-all block group"
    >
      <div className="relative w-full h-35 bg-neutral-9 flex items-center justify-center rounded mb-4 overflow-hidden">
        {photo ? (
          <Image
            src={photo}
            alt={`${auction.brand} ${auction.model}`}
            fill
            className="object-contain"
          />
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
            <p className="text-xs text-neutral-5 mt-0.5">
              Serial: {auction.serial}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1.5 shrink-0">
          <span className={`w-1.5 h-1.5 rounded-full ${status.dotColor}`} />
          <span className={`text-[11px] font-semibold ${status.statusColor}`}>
            {status.label}
          </span>
        </div>
      </div>

      <div className="flex items-center justify-between pt-3 border-t border-neutral-8">
        <div className="flex items-center gap-1.5">
          <Clock className="w-3.5 h-3.5 text-countdown shrink-0" />
          <span className="text-xs font-semibold text-countdown whitespace-nowrap">
            {formatTimeRemaining(auction.endsAt)}
          </span>
        </div>
        <span className="text-xs text-neutral-3 whitespace-nowrap">
          {auction.bidCount === 0 ? (
            <span className="text-neutral-5">No bids yet</span>
          ) : (
            <>
              <span className="font-bold text-black">{auction.bidCount}</span>
              {" "}
              {auction.bidCount === 1 ? "bid" : "bids"}
            </>
          )}
        </span>
      </div>
    </Link>
  );
}

// Terminal auction the seller can re-list. Links to detail; a separate
// Re-list action clones it into a fresh listing.
function PastCard({ auction }: { auction: Auction }) {
  const photo = auction.photos[0];
  const label = auction.status === "closed" ? "Closed" : "Ended";

  return (
    <div className="bg-white border border-neutral-8 p-5 flex flex-col">
      <Link href={`/seller/listings/${auction.id}`} className="block group">
        <div className="relative w-full h-35 bg-neutral-9 flex items-center justify-center rounded mb-4 overflow-hidden">
          {photo ? (
            <Image
              src={photo}
              alt={`${auction.brand} ${auction.model}`}
              fill
              className="object-contain opacity-80 group-hover:opacity-100 transition-opacity"
            />
          ) : (
            <Watch className="w-10 h-10 text-neutral-5 group-hover:text-primary/40 transition-colors" />
          )}
        </div>

        <div className="flex items-start justify-between gap-2 mb-3">
          <div className="min-w-0">
            <p className="text-sm font-bold text-black truncate">
              {auction.brand} {auction.model}
            </p>
            {auction.reference && (
              <p className="text-xs text-neutral-5 mt-0.5 truncate">
                {auction.reference}
              </p>
            )}
          </div>
          <span className="text-[11px] font-semibold text-neutral-5 border border-neutral-7 px-2 py-0.5 rounded-full shrink-0">
            {label}
          </span>
        </div>
      </Link>

      <div className="flex items-center justify-between gap-2 pt-3 border-t border-neutral-8 mt-auto">
        <span className="text-xs text-neutral-4 whitespace-nowrap">
          £{auction.aiValuationMin.toLocaleString()} – £
          {auction.aiValuationMax.toLocaleString()}
        </span>
        <Link
          href={`/seller/listings/new?relistFrom=${auction.id}`}
          className="flex items-center gap-1.5 text-xs font-semibold text-primary border border-primary/30 px-3 py-1.5 rounded-lg hover:bg-primary/5 transition-colors shrink-0"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Re-list
        </Link>
      </div>
    </div>
  );
}

export default function AuctionDashboard({
  auctions,
  transactions,
  pastAuctions = [],
}: {
  auctions: Auction[];
  transactions: SellerTransaction[];
  pastAuctions?: Auction[];
}) {
  const { data: session } = useSession();
  const userName = session?.user?.name?.split(" ")[0] || "Seller";
  const live = auctions.filter((a) => a.status === "active");
  const featured = live[0];
  const secondary = live.slice(1);
  const activeTransactions = transactions.filter(
    (tx) => tx.status !== "complete" && tx.status !== "completed",
  );
  const completedTransactions = transactions.filter(
    (tx) => tx.status === "complete" || tx.status === "completed",
  );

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

      {/* Featured live auction */}
      {featured && (
        <div className="mb-8 md:mb-10">
          <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
            <Gavel className="w-4 h-4 text-neutral-4" />
            <h2 className="text-sm font-semibold text-black">Live Auction</h2>
          </div>
          <FeaturedCard auction={featured} />
        </div>
      )}

      {/* Active Transactions */}
      {(activeTransactions.length > 0 || completedTransactions.length > 0) && (
        <div className="mb-8 md:mb-10">
          <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
            <Handshake className="w-4 h-4 text-neutral-4" />
            <h2 className="text-sm font-semibold text-black">
              Active Transactions
            </h2>
          </div>
          {activeTransactions.length === 0 ? (
            <p className="text-sm text-neutral-4">No active transactions.</p>
          ) : (
            <div className="flex flex-col gap-3">
              {activeTransactions.map((tx) => {
                const badge = getTxBadge(tx);
                return (
                  <Link
                    key={tx.id}
                    href={`/seller/transactions/${tx.id}`}
                    className="bg-white border border-neutral-8 p-4 md:p-5 hover:border-primary/30 hover:shadow-sm transition-all block group rounded-lg"
                  >
                  <div className="flex items-center gap-4">
                    <div className="w-12 h-12 bg-success/10 rounded-lg flex items-center justify-center shrink-0">
                      <Handshake className="w-6 h-6 text-success" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <p className="text-sm font-bold text-black">
                          {tx.brand} {tx.model}
                          {tx.reference && (
                            <span className="font-normal text-neutral-4">
                              {" "}· {tx.reference}
                            </span>
                          )}
                        </p>
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${badge.className}`}>
                          {badge.label}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-5 mt-0.5">
                        Sold for{" "}
                        <span className="font-semibold text-black">
                          {fmt(tx.amount)}
                        </span>
                        {tx.dealerName && (
                          <>
                            {" "}to{" "}
                            <span className="font-semibold text-black">
                              {tx.dealerName}
                            </span>
                          </>
                        )}
                      </p>
                      <p className="text-[11px] text-neutral-5 mt-0.5">
                        Updated {timeAgo(tx.updatedAt)}
                      </p>
                    </div>
                    <ChevronRight className="w-5 h-5 text-neutral-5 group-hover:text-primary transition-colors shrink-0" />
                  </div>
                  </Link>
                );
              })}
            </div>
          )}
        </div>
      )}

      {completedTransactions.length > 0 && (
        <div className="mb-8 md:mb-10">
          <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
            <Handshake className="w-4 h-4 text-neutral-4" />
            <h2 className="text-sm font-semibold text-black">
              Completed Transactions
            </h2>
          </div>
          <div className="flex flex-col gap-3">
            {completedTransactions.map((tx) => (
              <Link
                key={tx.id}
                href={`/seller/transactions/${tx.id}`}
                className="bg-white border border-neutral-8 p-4 md:p-5 hover:border-success/40 hover:shadow-sm transition-all block group rounded-lg"
              >
                <div className="flex items-center gap-4">
                  <div className="w-12 h-12 bg-success/10 rounded-lg flex items-center justify-center shrink-0">
                    <Handshake className="w-6 h-6 text-success" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="text-sm font-bold text-black">
                        {tx.brand} {tx.model}
                        {tx.reference && (
                          <span className="font-normal text-neutral-4">
                            {" "}· {tx.reference}
                          </span>
                        )}
                      </p>
                      <span className="text-xs font-semibold text-success bg-success/10 px-2 py-0.5 rounded-full">
                        Complete
                      </span>
                    </div>
                    <p className="text-xs text-neutral-5 mt-0.5">
                      Sold for{" "}
                      <span className="font-semibold text-black">
                        {fmt(tx.amount)}
                      </span>
                      {tx.dealerName && (
                        <>
                          {" "}to{" "}
                          <span className="font-semibold text-black">
                            {tx.dealerName}
                          </span>
                        </>
                      )}
                    </p>
                    <p className="text-[11px] text-neutral-5 mt-0.5">
                      Updated {timeAgo(tx.updatedAt)}
                    </p>
                  </div>
                  <ChevronRight className="w-5 h-5 text-neutral-5 group-hover:text-success transition-colors shrink-0" />
                </div>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Other active auctions */}
      {secondary.length > 0 && (
        <div>
          <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
            <LayoutGrid className="w-4 h-4 text-neutral-4" />
            <h2 className="text-sm font-semibold text-black">
              Other Active Auctions
            </h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {secondary.map((a) => (
              <SecondaryCard key={a.id} auction={a} />
            ))}
          </div>
        </div>
      )}

      {/* Past auctions — terminal listings the seller can re-list */}
      {pastAuctions.length > 0 && (
        <div className="mt-8 md:mt-10">
          <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
            <RotateCcw className="w-4 h-4 text-neutral-4" />
            <h2 className="text-sm font-semibold text-black">Past Auctions</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {pastAuctions.map((a) => (
              <PastCard key={a.id} auction={a} />
            ))}
          </div>
        </div>
      )}
    </>
  );
}
