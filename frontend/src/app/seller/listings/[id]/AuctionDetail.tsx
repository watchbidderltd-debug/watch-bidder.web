"use client";

import { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  Watch,
  Loader2,
  MapPin,
  XCircle,
  Check,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  Handshake,
  RotateCcw,
} from "lucide-react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import StripeSetupModal from "@/components/StripeSetupModal";

const SELLER_FEE_RATE = parseFloat(process.env.NEXT_PUBLIC_SELLER_FEE_RATE ?? '0.02');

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

interface Bid {
  id: string;
  amount: number;
  status: string;
  createdAt: string;
  distanceMiles: number | null;
  transactionId: string | null;
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

function formatTimeLeft(endsAt: string, now: number) {
  const diff = new Date(endsAt).getTime() - now;
  if (diff <= 0) return { days: "00", hrs: "00", min: "00", sec: "00" };
  return {
    days: String(Math.floor(diff / (1000 * 60 * 60 * 24))).padStart(2, "0"),
    hrs: String(Math.floor((diff / (1000 * 60 * 60)) % 24)).padStart(2, "0"),
    min: String(Math.floor((diff / (1000 * 60)) % 60)).padStart(2, "0"),
    sec: String(Math.floor((diff / 1000) % 60)).padStart(2, "0"),
  };
}

function accessoryTags(hasBox: boolean, hasPapers: boolean) {
  const tags = [];
  if (hasBox) tags.push("Box");
  if (hasPapers) tags.push("Papers");
  return tags;
}

export default function AuctionDetail({ auction }: { auction: Auction }) {
  const router = useRouter();
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [now, setNow] = useState(Date.now());
  const [showConfirm, setShowConfirm] = useState(false);
  const [closing, setClosing] = useState(false);
  const [bids, setBids] = useState<Bid[]>([]);
  const [showAllBids, setShowAllBids] = useState(false);

  // Accept bid flow
  const [acceptingBid, setAcceptingBid] = useState<Bid | null>(null);
  const [showStripeModal, setShowStripeModal] = useState(false);
  const [accepting, setAccepting] = useState(false);
  const [acceptError, setAcceptError] = useState<string | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [acceptedTxId, setAcceptedTxId] = useState<string | null>(null);

  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);

  useEffect(() => {
    api
      .get<Bid[]>(`/auctions/${auction.id}/bids`)
      .then((res) => setBids(res.data))
      .catch(() => {});
  }, [auction.id]);

  // Auto-redirect after success modal
  useEffect(() => {
    if (showSuccessModal && acceptedTxId) {
      const timer = setTimeout(() => {
        router.push(`/seller/transactions/${acceptedTxId}`);
      }, 2000);
      return () => clearTimeout(timer);
    }
  }, [showSuccessModal, acceptedTxId, router]);

  const timeLeft = formatTimeLeft(auction.endsAt, now);
  const watchName = `${auction.brand} ${auction.model}`;
  const isEnded = auction.status === "ended";
  const isActive = auction.status === "active";
  const isClosed = auction.status === "closed";
  const isSold = auction.status === "sold";
  const isFrozen = auction.status === "frozen";

  const acceptedBid = bids.find((b) => b.status === "accepted");

  const handleClose = async () => {
    setClosing(true);
    try {
      await api.patch(`/auctions/${auction.id}/close`);
      router.push("/seller/dashboard");
    } finally {
      setClosing(false);
    }
  };

  // Step 1: confirmation modal confirmed → open Stripe
  const handleConfirmAccept = () => {
    setAcceptError(null);
    setShowStripeModal(true);
  };

  // Step 2: Stripe succeeded → call accept API
  const handleStripeSuccess = async () => {
    if (!acceptingBid) return;
    setShowStripeModal(false);
    setAccepting(true);
    setAcceptError(null);
    try {
      const res = await api.post<{ transactionId: string }>(
        `/auctions/${auction.id}/bids/${acceptingBid.id}/accept`,
      );
      setAcceptingBid(null);
      setAcceptedTxId(res.data.transactionId);
      setShowSuccessModal(true);
      api
        .get<Bid[]>(`/auctions/${auction.id}/bids`)
        .then((r) => setBids(r.data))
        .catch(() => {});
    } catch (err: unknown) {
      const raw = (err as { response?: { data?: { message?: unknown } } })
        ?.response?.data?.message;
      const msg =
        typeof raw === 'string'
          ? raw
          : 'Failed to accept bid. Please try again.';
      setAcceptError(msg);
    } finally {
      setAccepting(false);
    }
  };

  const handleStripeCancel = () => {
    setShowStripeModal(false);
  };

  const tags = accessoryTags(auction.hasBox, auction.hasPapers);

  const details = [
    { label: "Brand", value: auction.brand },
    { label: "Model", value: auction.model },
    auction.reference && { label: "Reference", value: auction.reference },
    auction.serial && { label: "Serial", value: auction.serial },
    auction.year && { label: "Year", value: auction.year },
    { label: "Condition", value: auction.condition?.toUpperCase() },
    {
      label: "Fulfilment",
      value:
        [auction.fulfilmentShip && "Ship", auction.fulfilmentMeetup && "Meetup"]
          .filter(Boolean)
          .join(", ") || "—",
    },
    {
      label: "Dealer Reach",
      value: auction.dealerRadiusMiles
        ? `Within ${auction.dealerRadiusMiles} miles`
        : "Nationwide",
    },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div>
      {/* Close confirmation modal */}
      {showConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">
              Close this auction?
            </h2>
            <p className="text-sm text-neutral-4 mb-4">
              This will permanently close the auction for{" "}
              <span className="font-semibold text-black">{watchName}</span>. It
              will no longer be visible to dealers and cannot be reopened.
            </p>
            <div className="flex items-start gap-3 bg-error/5 border border-error/20 rounded-lg px-4 py-3 mb-6">
              <XCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
              <div className="text-sm text-neutral-3">
                <p className="mb-2">Closing this auction will:</p>
                <ul className="list-disc list-inside text-neutral-4 space-y-1">
                  <li>Notify all bidders that the auction has been cancelled</li>
                  <li>Remove the listing from the marketplace</li>
                </ul>
              </div>
            </div>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setShowConfirm(false)}
                disabled={closing}
                className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
              >
                Keep Auction Open
              </button>
              <button
                onClick={handleClose}
                disabled={closing}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-error rounded-lg hover:bg-error/90 transition-colors disabled:opacity-50"
              >
                {closing && <Loader2 className="w-4 h-4 animate-spin" />}
                {closing ? "Closing..." : "Close Auction Permanently"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Accept bid confirmation modal */}
      {acceptingBid && !showStripeModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
            <h2 className="text-lg font-semibold text-black mb-2">
              Accept this bid?
            </h2>
            <p className="text-sm text-neutral-4 mb-3">
              Accepting this bid for your{" "}
              <span className="font-semibold text-black">{watchName}</span>{" "}
              will end the auction and notify the winning dealer.
            </p>
            <div className="bg-neutral-9 rounded-lg px-4 py-3 mb-4 space-y-1.5">
              <div className="flex justify-between text-sm">
                <span className="text-neutral-4">Bid amount</span>
                <span className="font-semibold text-black">£{acceptingBid.amount.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-neutral-4">Platform fee (2%)</span>
                <span className="text-neutral-3">−£{Math.round(acceptingBid.amount * SELLER_FEE_RATE).toLocaleString()}</span>
              </div>
              <div className="h-px bg-neutral-7" />
              <div className="flex justify-between text-sm">
                <span className="font-semibold text-neutral-4">Net payout to you</span>
                <span className="font-bold text-black">£{(acceptingBid.amount - Math.round(acceptingBid.amount * SELLER_FEE_RATE)).toLocaleString()}</span>
              </div>
            </div>
            <div className="flex items-start gap-3 bg-amber-50 border border-amber-200 rounded-lg px-4 py-3 mb-6">
              <AlertCircle className="w-4 h-4 text-amber-500 shrink-0 mt-0.5" />
              <p className="text-sm text-amber-700">
                This action cannot be undone. The auction will close
                immediately.
              </p>
            </div>
            {acceptError && (
              <div className="flex items-start gap-2 bg-error/5 border border-error/20 rounded-lg px-4 py-3 mb-4">
                <AlertCircle className="w-4 h-4 text-error shrink-0 mt-0.5" />
                <p className="text-sm text-error">{acceptError}</p>
              </div>
            )}
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setAcceptingBid(null)}
                disabled={accepting}
                className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleConfirmAccept}
                disabled={accepting}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
              >
                {accepting && <Loader2 className="w-4 h-4 animate-spin" />}
                {accepting ? "Accepting..." : "Continue"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Stripe card setup modal */}
      {showStripeModal && (
        <StripeSetupModal
          onSuccess={handleStripeSuccess}
          onCancel={handleStripeCancel}
        />
      )}

      {/* Success modal */}
      {showSuccessModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
          <div className="bg-white rounded-2xl p-8 w-full max-w-sm shadow-xl text-center">
            <div className="w-16 h-16 rounded-full bg-success/10 flex items-center justify-center mx-auto mb-4">
              <CheckCircle className="w-8 h-8 text-success" />
            </div>
            <h2 className="text-xl font-bold text-black mb-2">Bid Accepted!</h2>
            <p className="text-sm text-neutral-4">
              The dealer has been notified. Redirecting to transaction...
            </p>
          </div>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center justify-between mb-6 md:mb-8">
        <div className="flex items-center gap-3">
          <Link
            href="/seller/dashboard"
            className="p-1.5 rounded-lg hover:bg-neutral-8 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-black" />
          </Link>
          <h1 className="text-xl md:text-2xl font-semibold text-black">
            {watchName}
          </h1>
        </div>
        <div className="flex items-center gap-3">
          {isActive && (
            <button
              onClick={() => setShowConfirm(true)}
              className="text-xs font-semibold text-error border border-error/30 px-3 py-1.5 rounded-lg hover:bg-error/5 transition-colors"
            >
              Close Auction
            </button>
          )}
          {isActive && (
            <span className="flex items-center gap-1.5 text-xs font-semibold text-success">
              <span className="w-2 h-2 rounded-full bg-success" />
              LIVE
            </span>
          )}
          {(isEnded || isClosed) && (
            <button
              onClick={() =>
                router.push(`/seller/listings/new?relistFrom=${auction.id}`)
              }
              className="flex items-center gap-1.5 text-xs font-semibold text-primary border border-primary/30 px-3 py-1.5 rounded-lg hover:bg-primary/5 transition-colors"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Re-list
            </button>
          )}
          {(isEnded || isClosed) && (
            <span className="text-xs font-semibold text-neutral-5 border border-neutral-7 px-3 py-1.5 rounded-lg">
              {isEnded ? "Ended" : "Closed"}
            </span>
          )}
          {isSold && (
            <span className="text-xs font-semibold text-success border border-success/30 px-3 py-1.5 rounded-lg">
              Sold
            </span>
          )}
        </div>
      </div>

      {/* Frozen banner */}
      {isFrozen && (
        <div className="flex items-start gap-4 bg-warning/5 border border-warning/30 rounded-xl p-4 md:p-5 mb-6">
          <div className="w-10 h-10 rounded-full bg-warning/10 flex items-center justify-center shrink-0">
            <AlertTriangle className="w-5 h-5 text-warning" />
          </div>
          <div>
            <p className="text-sm font-semibold text-warning">Auction paused</p>
            <p className="text-xs text-neutral-4 mt-0.5">
              This auction is temporarily paused while your account is under review. No new bids can be placed or accepted.
            </p>
          </div>
        </div>
      )}

      {/* Sold banner */}
      {isSold && acceptedBid?.transactionId && (
        <Link
          href={`/seller/transactions/${acceptedBid.transactionId}`}
          className="flex items-center gap-4 bg-success/10 border border-success/30 rounded-xl p-4 md:p-5 mb-6 hover:bg-success/15 transition-colors"
        >
          <div className="w-10 h-10 rounded-full bg-success/20 flex items-center justify-center shrink-0">
            <Handshake className="w-5 h-5 text-success" />
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-black">
              Auction completed — deal agreed
            </p>
            <p className="text-xs text-neutral-4 mt-0.5">
              Accepted bid of{" "}
              <span className="font-semibold text-black">
                £{acceptedBid.amount.toLocaleString()}
              </span>
            </p>
          </div>
          <span className="text-xs font-semibold text-success whitespace-nowrap">
            View Transaction →
          </span>
        </Link>
      )}

      {/* Main grid */}
      <div className="grid grid-cols-1 lg:grid-cols-[1fr_380px] gap-6 mb-6 md:mb-8">

        {/* Left column */}
        <div className="flex flex-col gap-6">

          {/* Photo gallery */}
          <div>
            <div className="relative w-full aspect-video bg-neutral-8 rounded-lg overflow-hidden mb-3">
              {auction.photos[selectedPhoto] ? (
                <Image
                  src={auction.photos[selectedPhoto]}
                  alt={watchName}
                  fill
                  className="object-contain"
                />
              ) : (
                <div className="absolute inset-0 flex items-center justify-center">
                  <Watch className="w-16 h-16 text-neutral-5" />
                </div>
              )}
            </div>
            <div className="grid grid-cols-4 gap-2">
              {auction.photos.length > 0
                ? auction.photos.slice(0, 4).map((photo, i) => (
                    <button
                      key={i}
                      onClick={() => setSelectedPhoto(i)}
                      className={`relative aspect-3/2 bg-neutral-8 rounded-lg overflow-hidden border-2 transition-colors ${
                        i === selectedPhoto
                          ? "border-primary"
                          : "border-transparent"
                      }`}
                    >
                      <Image
                        src={photo}
                        alt=""
                        fill
                        className="object-contain"
                      />
                    </button>
                  ))
                : [0, 1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className={`aspect-3/2 bg-neutral-8 rounded-lg flex items-center justify-center border-2 ${
                        i === 0 ? "border-primary" : "border-transparent"
                      }`}
                    >
                      <Watch className="w-5 h-5 text-neutral-5" />
                    </div>
                  ))}
            </div>
          </div>

          {/* Watch details */}
          <div className="bg-white border border-neutral-8 p-5">
            <h2 className="text-base font-semibold text-black mb-3">
              Watch Details
            </h2>
            <div className="grid grid-cols-2 gap-x-8 gap-y-0">
              {details.map(({ label, value }) => (
                <div
                  key={label}
                  className="flex items-center justify-between py-2.5 border-b border-neutral-8"
                >
                  <span className="text-xs text-neutral-4 uppercase tracking-wide font-medium">
                    {label}
                  </span>
                  <span className="text-sm font-medium text-black">{value}</span>
                </div>
              ))}
              <div className="flex items-center justify-between py-2.5 border-b border-neutral-8">
                <span className="text-xs text-neutral-4 uppercase tracking-wide font-medium">
                  Included
                </span>
                {tags.length > 0 ? (
                  <div className="flex flex-wrap gap-1 justify-end">
                    {tags.map((tag) => (
                      <span
                        key={tag}
                        className="px-2 py-0.5 text-xs font-medium bg-neutral-9 border border-neutral-7 rounded-full text-neutral-2"
                      >
                        {tag}
                      </span>
                    ))}
                  </div>
                ) : (
                  <span className="text-sm font-medium text-black">
                    Watch Only
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Seller notes */}
          {auction.description && (
            <div className="bg-white border border-neutral-8 p-5">
              <h2 className="text-base font-semibold text-black mb-3">
                Seller Notes
              </h2>
              <p className="text-sm text-neutral-3 leading-relaxed">
                {auction.description}
              </p>
            </div>
          )}
        </div>

        {/* Right: sticky info card */}
        <div className="lg:self-start lg:sticky lg:top-24">
          <div className="bg-white border border-neutral-8 p-5">
            <h2 className="text-base font-semibold text-black mb-4">
              Auction Info
            </h2>

            {/* Countdown */}
            <div className="mb-4">
              <span className="text-xs text-neutral-4 uppercase tracking-wide font-medium block mb-2">
                {isEnded || isClosed || isSold ? "Ended" : "Time Left"}
              </span>
              <div className="grid grid-cols-4 gap-2">
                {[
                  { value: timeLeft.days, label: "Days" },
                  { value: timeLeft.hrs, label: "Hrs" },
                  { value: timeLeft.min, label: "Min" },
                  { value: timeLeft.sec, label: "Sec" },
                ].map((t) => (
                  <div
                    key={t.label}
                    className="bg-neutral-9 border border-neutral-8 rounded-lg py-2 text-center"
                  >
                    <span className="block text-lg font-bold text-black">
                      {t.value}
                    </span>
                    <span className="text-[10px] text-neutral-4 uppercase">
                      {t.label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Estimate */}
            <div className="py-3 border-y border-neutral-8">
              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-4 uppercase tracking-wide font-medium">
                  Estimate
                </span>
                <span className="text-sm font-bold text-black">
                  £{auction.aiValuationMin.toLocaleString()} –{" "}
                  £{auction.aiValuationMax.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Total Bids */}
            <div className="py-3 border-b border-neutral-8">
              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-4 uppercase tracking-wide font-medium">
                  Total Bids
                </span>
                <span className="text-sm font-bold text-black">{bids.length}</span>
              </div>
            </div>

            {/* Highest Bid */}
            <div className="py-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-neutral-4 uppercase tracking-wide font-medium">
                  Highest Bid
                </span>
                <span className="text-sm font-bold text-black">
                  {bids.length > 0
                    ? `£${Math.max(...bids.map((b) => b.amount)).toLocaleString()}`
                    : "—"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Ended banner */}
      {isEnded && (
        <div className="bg-accent-orange/10 border border-accent-orange/30 rounded-xl p-5 mb-6 text-center">
          <p className="text-lg font-semibold text-black mb-1">
            Auction has ended
          </p>
          <p className="text-sm text-neutral-4 mb-4">
            Review the top bids below. Accept one to start a transaction, or
            decline all.
          </p>
          <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
            <button
              onClick={() =>
                router.push(`/seller/listings/new?relistFrom=${auction.id}`)
              }
              className="flex items-center gap-2 text-sm font-semibold text-white bg-primary px-5 py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
            >
              <RotateCcw className="w-4 h-4" />
              Re-list this watch
            </button>
            <button
              onClick={() => router.push("/seller/dashboard")}
              className="text-sm font-semibold text-neutral-4 hover:text-black transition-colors"
            >
              Decline All Bids & Return to Dashboard
            </button>
          </div>
        </div>
      )}

      {/* Closed banner */}
      {isClosed && (
        <div className="bg-neutral-8 border border-neutral-7 rounded-xl p-5 mb-6 text-center">
          <p className="text-base font-semibold text-neutral-3 mb-1">
            Auction closed
          </p>
          <p className="text-sm text-neutral-5 mb-4">
            This listing has been closed and is no longer visible to dealers.
          </p>
          <button
            onClick={() =>
              router.push(`/seller/listings/new?relistFrom=${auction.id}`)
            }
            className="inline-flex items-center gap-2 text-sm font-semibold text-white bg-primary px-5 py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
          >
            <RotateCcw className="w-4 h-4" />
            Re-list this watch
          </button>
        </div>
      )}

      {/* Bids section */}
      <div>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-5">
          <h2 className="text-lg font-semibold text-black">
            {showAllBids ? "All Bids" : "Top Bids"}
          </h2>

        </div>

        {bids.length === 0 ? (
          <p className="text-sm text-neutral-4">No bids yet.</p>
        ) : (() => {
          const topBids = bids.slice(0, 3);
          const displayBids = showAllBids ? bids : topBids;

          return (
            <div className="flex flex-col gap-3">
              {displayBids.map((bid, index) => {
                return (
                  <div
                    key={bid.id}
                    className={`bg-white rounded-xl border px-4 md:px-6 py-4 ${
                      bid.status === "accepted"
                        ? "border-success/30 bg-success/5"
                        : bid.status === "frozen"
                        ? "border-warning/30 bg-warning/5"
                        : "border-neutral-8"
                    }`}
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-9 h-9 rounded-full bg-neutral-9 flex items-center justify-center text-sm font-bold text-neutral-3 shrink-0">
                        {bid.status === "accepted" ? (
                          <Check className="w-4 h-4 text-success" />
                        ) : (
                          index + 1
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-black">
                            Bid #{index + 1}
                          </span>
                          <span className="text-lg font-bold text-black">
                            £{bid.amount.toLocaleString()}
                          </span>
                          {bid.status === "accepted" && (
                            <span className="text-xs font-semibold text-success">
                              Accepted
                            </span>
                          )}
                          {bid.status === "declined" && (
                            <span className="text-xs text-neutral-4">
                              Declined
                            </span>
                          )}
                          {bid.status === "frozen" && (
                            <span className="text-xs font-semibold text-warning">
                              Paused — bidder under review
                            </span>
                          )}
                        </div>
                        <div className="flex items-center gap-3 mt-1">
                          {bid.distanceMiles !== null && (
                            <span className="flex items-center gap-1 text-xs text-neutral-5">
                              <MapPin className="w-3 h-3" />
                              ~{bid.distanceMiles} miles away
                            </span>
                          )}
                          <span className="text-xs text-neutral-5">
                            {timeAgo(bid.createdAt)}
                          </span>
                        </div>
                        <div className="mt-2.5 bg-neutral-9 rounded-lg px-3 py-2 space-y-1">
                          <div className="flex justify-between text-xs">
                            <span className="text-neutral-4">Platform fee (2%)</span>
                            <span className="text-neutral-3">−£{Math.round(bid.amount * SELLER_FEE_RATE).toLocaleString()}</span>
                          </div>
                          <div className="flex justify-between text-xs">
                            <span className="font-semibold text-neutral-4">Net payout to you</span>
                            <span className="font-semibold text-black">£{(bid.amount - Math.round(bid.amount * SELLER_FEE_RATE)).toLocaleString()}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {(isActive || isEnded) && bid.status === "active" && (
                          <button
                            onClick={() => setAcceptingBid(bid)}
                            className="flex items-center gap-1.5 text-sm font-semibold text-success border border-success rounded-lg px-3 py-2 hover:bg-success/5 transition-colors whitespace-nowrap"
                          >
                            <Check className="w-4 h-4" />
                            Accept
                          </button>
                        )}
                        {bid.status === "accepted" && bid.transactionId && (
                          <Link
                            href={`/seller/transactions/${bid.transactionId}`}
                            className="text-xs font-semibold text-success border border-success/30 rounded-lg px-3 py-2 hover:bg-success/5 transition-colors whitespace-nowrap"
                          >
                            View Transaction →
                          </Link>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {bids.length > 3 && (
                <button
                  onClick={() => setShowAllBids(!showAllBids)}
                  className="text-sm font-semibold text-primary hover:text-primary/80 transition-colors mt-1 self-start"
                >
                  {showAllBids
                    ? "Show Top 3 Only"
                    : `View All ${bids.length} Bids`}
                </button>
              )}
            </div>
          );
        })()}
      </div>
    </div>
  );
}
