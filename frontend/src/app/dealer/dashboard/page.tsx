"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  Gavel,
  Handshake,
  ChevronRight,
  Package,
  Bell,
  Heart,
  PlusCircle,
  Clock,
  Sparkles,
  ArrowRight,
  History,
  Star,
  X,
} from "lucide-react";
import { useSession } from "@/lib/auth-client";
import api from "@/lib/api";
import type { FavouriteItem } from "@/lib/inventory";
import type { ReviewPrompt } from "@/lib/offers";
import DealerSearchBar from "@/components/dealer/DealerSearchBar";

// ── Types ─────────────────────────────────────────────────────────────────────

interface DealerAuction {
  id: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  condition: string;
  endsAt: string;
  createdAt: string;
  photos: string[];
  myBidAmount: number | null;
  expectedPrice?: number | null;
}

interface DealerTransaction {
  id: string;
  amount: number;
  status: string;
  sellerId: string;
  dealerId: string;
  disputeRaisedAt: string | null;
  createdAt: string;
  updatedAt: string;
  auctionId: string;
  brand: string;
  model: string;
  reference: string;
  photos: string[];
  audience: string;
  sellerName: string;
  dealerName: string;
}

// A single "Recently viewed" entry — an auction or inventory item the dealer
// opened. `status`/`endsAt` are the live values so the card reflects reality.
interface RecentView {
  kind: "auction" | "inventory";
  id: string;
  brand: string;
  model: string;
  reference: string;
  photos: string[];
  status: string;
  endsAt: string | null;
  askingPrice: number | null;
  viewedAt: string;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: "GBP",
    minimumFractionDigits: 0,
  }).format(n);

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function getTimeRemaining(endsAt: string, now: number) {
  const diff = new Date(endsAt).getTime() - now;
  if (diff <= 0) return "Ended";
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff / 60000) % 60);
  const s = Math.floor((diff / 1000) % 60);
  return `${String(h).padStart(2, "0")}h ${String(m).padStart(2, "0")}m ${String(s).padStart(2, "0")}s`;
}

function getTimeProgress(createdAt: string, endsAt: string, now: number) {
  const start = new Date(createdAt).getTime();
  const end = new Date(endsAt).getTime();
  const elapsed = now - start;
  return Math.min(100, Math.max(0, (elapsed / (end - start)) * 100));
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

function getTxBadge(tx: DealerTransaction) {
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

// ── Discover card (horizontal scroll rows) ─────────────────────────────────────

function DiscoverCard({
  auction,
  now,
}: {
  auction: DealerAuction;
  now: number;
}) {
  return (
    <Link
      href={`/dealer/auctions/${auction.id}`}
      className="group w-56 shrink-0 snap-start bg-white border border-neutral-8 rounded-xl overflow-hidden hover:border-primary/40 hover:shadow-sm transition-all flex flex-col"
    >
      <div className="relative w-full aspect-4/3 bg-neutral-8 flex items-center justify-center overflow-hidden">
        {auction.photos[0] ? (
          <Image
            src={auction.photos[0]}
            alt={`${auction.brand} ${auction.model}`}
            width={224}
            height={168}
            className="w-full h-full object-contain"
          />
        ) : (
          <Package className="w-10 h-10 text-neutral-6" />
        )}
        <span className="absolute top-2 left-2 inline-flex items-center gap-1 bg-black/75 text-white text-[11px] font-semibold px-2 py-1 rounded-full tabular-nums">
          <Clock className="w-3 h-3" />
          {getTimeRemaining(auction.endsAt, now)}
        </span>
      </div>
      <div className="p-3 flex flex-col gap-2 flex-1">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-black leading-tight truncate">
            {auction.brand} {auction.model}
          </h3>
          {auction.reference && (
            <p className="text-xs text-neutral-5 truncate mt-0.5">
              {auction.reference}
            </p>
          )}
        </div>
        <p className="text-xs text-neutral-5">
          <span className="uppercase tracking-wide">Condition</span> ·{" "}
          <span className="text-black font-semibold capitalize">
            {auction.condition}
          </span>
        </p>
        {auction.expectedPrice != null && auction.expectedPrice > 0 && (
          <p className="text-xs text-neutral-5">
            <span className="uppercase tracking-wide">Guide</span> ·{" "}
            <span className="text-black font-bold">
              {fmt(auction.expectedPrice)}
            </span>
          </p>
        )}
        <span className="mt-auto inline-flex items-center gap-1 text-xs font-semibold text-primary">
          Place bid
          <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

// ── Recently viewed card ───────────────────────────────────────────────────────

// Derive the live-status treatment for a recently-viewed item: a badge label
// (and dimmed image) once it's no longer actionable, or a live countdown pill
// for a still-running auction.
function recentStatus(item: RecentView, now: number) {
  if (item.kind === "auction") {
    if (item.status === "sold") return { badge: "Sold", dim: true };
    const ended =
      item.status !== "active" ||
      (item.endsAt != null && new Date(item.endsAt).getTime() <= now);
    if (ended) return { badge: "Ended", dim: true };
    return { badge: null, dim: false };
  }
  if (item.status === "sold") return { badge: "Sold", dim: true };
  if (item.status === "reserved") return { badge: "Reserved", dim: true };
  if (item.status === "hidden") return { badge: "Unavailable", dim: true };
  return { badge: null, dim: false };
}

function RecentlyViewedCard({
  item,
  now,
}: {
  item: RecentView;
  now: number;
}) {
  const href =
    item.kind === "auction"
      ? `/dealer/auctions/${item.id}`
      : `/dealer/inventory/${item.id}`;
  const { badge, dim } = recentStatus(item, now);
  const isLiveAuction = item.kind === "auction" && badge === null;

  return (
    <Link
      href={href}
      className="group w-44 shrink-0 snap-start bg-white border border-neutral-8 rounded-xl overflow-hidden hover:border-primary/40 hover:shadow-sm transition-all flex flex-col"
    >
      <div className="relative w-full aspect-square bg-neutral-8 flex items-center justify-center overflow-hidden">
        {item.photos[0] ? (
          <Image
            src={item.photos[0]}
            alt={`${item.brand} ${item.model}`}
            width={176}
            height={176}
            className={`w-full h-full object-contain ${dim ? "opacity-40" : ""}`}
          />
        ) : (
          <Package className="w-9 h-9 text-neutral-6" />
        )}
        {isLiveAuction && item.endsAt && (
          <span className="absolute top-2 left-2 inline-flex items-center gap-1 bg-black/75 text-white text-[11px] font-semibold px-2 py-1 rounded-full tabular-nums">
            <Clock className="w-3 h-3" />
            {getTimeRemaining(item.endsAt, now)}
          </span>
        )}
        {badge && (
          <span className="absolute top-2 left-2 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/75 text-white">
            {badge}
          </span>
        )}
      </div>
      <div className="p-3 flex flex-col gap-1 flex-1">
        <h3 className="text-sm font-bold text-black leading-tight truncate">
          {item.brand} {item.model}
        </h3>
        {item.reference && (
          <p className="text-xs text-neutral-5 truncate">{item.reference}</p>
        )}
        <p className="mt-auto text-xs font-semibold text-black">
          {item.kind === "auction"
            ? "Auction"
            : item.askingPrice != null
              ? fmt(item.askingPrice)
              : "On application"}
        </p>
      </div>
    </Link>
  );
}

// ── Component ─────────────────────────────────────────────────────────────────

export default function DealerDashboard() {
  const { data: session } = useSession();
  const firstName = session?.user?.name?.split(" ")[0] ?? "Dealer";

  const [auctions, setAuctions] = useState<DealerAuction[]>([]);
  const [transactions, setTransactions] = useState<DealerTransaction[]>([]);
  const [favourites, setFavourites] = useState<FavouriteItem[]>([]);
  const [recentlyViewed, setRecentlyViewed] = useState<RecentView[]>([]);
  const [reviewPrompts, setReviewPrompts] = useState<ReviewPrompt[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    Promise.all([
      api.get<DealerAuction[]>("/dealer/auctions"),
      api.get<DealerTransaction[]>("/dealer/transactions"),
      // Secondary — never let a wishlist hiccup blank the dashboard.
      api
        .get<FavouriteItem[]>("/dealer/inventory/favourites")
        .catch(() => ({ data: [] as FavouriteItem[] })),
      // Secondary — history is nice-to-have, must not blank the dashboard.
      api
        .get<RecentView[]>("/dealer/recent-views")
        .catch(() => ({ data: [] as RecentView[] })),
      // Secondary — a review-nudge hiccup must never blank the dashboard.
      api
        .get<ReviewPrompt[]>("/dealer/deals/review-prompts")
        .catch(() => ({ data: [] as ReviewPrompt[] })),
    ])
      .then(([aRes, tRes, fRes, rRes, rpRes]) => {
        setAuctions(aRes.data);
        setTransactions(tRes.data);
        setFavourites(fRes.data);
        setRecentlyViewed(rRes.data);
        setReviewPrompts(rpRes.data);
      })
      .catch(() => setFetchError('Failed to load dashboard data. Please refresh.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  // Dismiss a review nudge: drop it from the card immediately, persist in the
  // background, and restore it if the request fails so the UI never lies.
  const dismissPrompt = async (dealId: string) => {
    const prev = reviewPrompts;
    setReviewPrompts((cur) => cur.filter((p) => p.id !== dealId));
    try {
      await api.post(`/dealer/deals/${dealId}/review-prompt/dismiss`);
    } catch {
      setReviewPrompts(prev);
    }
  };

  const activeTransactions = transactions.filter(
    (tx) =>
      tx.status !== "complete" &&
      tx.status !== "completed" &&
      tx.status !== "cancelled",
  );
  const completedTransactions = transactions.filter(
    (tx) => tx.status === "complete" || tx.status === "completed",
  );

  const activeAuctions = auctions
    .filter((a) => a.myBidAmount !== null)
    .sort((a, b) =>
      new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime(),
    );

  // Platform-wide auctions the dealer can act on but hasn't bid on yet.
  // These power the discovery rows so a brand-new dealer lands on content.
  const discoverPool = auctions.filter(
    (a) => a.myBidAmount == null && new Date(a.endsAt).getTime() > now,
  );
  const closingSoon = [...discoverPool]
    .sort((a, b) => new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime())
    .slice(0, 12);
  const closingSoonIds = new Set(closingSoon.map((a) => a.id));
  // Newest excludes what's already in Closing Soon so the two rows never dupe;
  // it only appears once there's surplus inventory beyond the closing batch.
  const newest = discoverPool
    .filter((a) => !closingSoonIds.has(a.id))
    .sort(
      (a, b) =>
        new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
    )
    .slice(0, 12);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="rounded-xl border border-error/20 bg-error/5 px-6 py-5 text-sm text-error">
        {fetchError}
      </div>
    );
  }

  return (
    <>
      {/* Welcome */}
      <div className="mb-8 md:mb-10 flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-[33px] font-semibold text-black leading-tight">
            Welcome back, {firstName}
          </h1>
          <p className="text-sm md:text-base text-neutral-4 mt-1">
            Browse auctions, manage your bids and track transactions.
          </p>
        </div>
        <Link
          href="/dealer/listings/new"
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-primary text-white text-sm font-semibold rounded-lg hover:bg-primary/90 transition-colors shrink-0"
        >
          <PlusCircle className="w-4 h-4" />
          List for dealers
        </Link>
      </div>

      {/* Global search — watches (auctions + inventory) and dealers */}
      <div className="mb-8">
        <DealerSearchBar />
      </div>

      {/* Reviews pending — nudge to review concluded deals; dismissible per deal */}
      {reviewPrompts.length > 0 && (
        <section className="mb-8">
          <div className="bg-white border border-warning/30 rounded-xl overflow-hidden">
            <div className="flex items-center gap-2 px-5 py-3.5 border-b border-neutral-8 bg-warning/5">
              <Star className="w-4 h-4 text-warning" />
              <h2 className="text-sm font-semibold text-black">
                Reviews pending ({reviewPrompts.length})
              </h2>
            </div>
            <ul className="divide-y divide-neutral-8">
              {reviewPrompts.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-4 py-3">
                  <Link
                    href={`/dealer/deals/${p.id}`}
                    className="group flex items-center gap-3 min-w-0 flex-1"
                  >
                    <div className="w-11 h-11 rounded-lg bg-neutral-8 overflow-hidden flex items-center justify-center shrink-0">
                      {p.photos?.[0] ? (
                        <Image
                          src={p.photos[0]}
                          alt={`${p.brand} ${p.model}`}
                          width={44}
                          height={44}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package className="w-5 h-5 text-neutral-6" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-black truncate group-hover:text-primary transition-colors">
                        {p.brand} {p.model}
                      </p>
                      <p className="text-xs text-neutral-4 mt-0.5 truncate">
                        Deal with {p.counterpartyName} ·{" "}
                        <span className="font-semibold text-black">
                          {fmt(p.agreedPrice)}
                        </span>
                      </p>
                    </div>
                  </Link>
                  <Link
                    href={`/dealer/deals/${p.id}`}
                    className="shrink-0 inline-flex items-center gap-1 text-xs font-semibold text-primary hover:underline"
                  >
                    Review
                    <ArrowRight className="w-3.5 h-3.5" />
                  </Link>
                  <button
                    type="button"
                    onClick={() => dismissPrompt(p.id)}
                    aria-label="Dismiss review reminder"
                    className="shrink-0 p-1.5 rounded-lg text-neutral-5 hover:text-black hover:bg-neutral-8 transition-colors"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {/* Recently viewed — quick return to items the dealer opened */}
      <section className="mb-8">
        <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
          <History className="w-4 h-4 text-neutral-4" />
          <h2 className="text-sm font-semibold text-black">Recently Viewed</h2>
        </div>
        {recentlyViewed.length === 0 ? (
          <p className="text-sm text-neutral-4">
            Nothing here yet. Watches you open from{" "}
            <Link
              href="/dealer/auctions"
              className="text-primary font-semibold hover:underline"
            >
              auctions
            </Link>{" "}
            or{" "}
            <Link
              href="/dealer/inventory/browse"
              className="text-primary font-semibold hover:underline"
            >
              inventory
            </Link>{" "}
            appear here for quick access.
          </p>
        ) : (
          <div className="flex gap-4 overflow-x-auto pb-2 snap-x -mx-4 px-4 md:mx-0 md:px-0">
            {recentlyViewed.map((item) => (
              <RecentlyViewedCard
                key={`${item.kind}-${item.id}`}
                item={item}
                now={now}
              />
            ))}
          </div>
        )}
      </section>

      {/* Discover — platform-wide auctions, actionable for any dealer */}
      {discoverPool.length === 0 ? (
        <section className="mb-8">
          <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
            <Gavel className="w-4 h-4 text-neutral-4" />
            <h2 className="text-sm font-semibold text-black">Live Auctions</h2>
          </div>
          <div className="bg-white border border-neutral-8 rounded-xl px-5 py-10 text-center">
            <Gavel className="w-8 h-8 text-neutral-6 mx-auto mb-3" />
            <p className="text-sm font-medium text-neutral-4">
              No live auctions right now
            </p>
            <p className="text-xs text-neutral-5 mt-1">
              New watches are listed daily — check back soon.
            </p>
          </div>
        </section>
      ) : (
        <>
          {/* Closing Soon */}
          <section className="mb-8">
            <div className="flex items-center justify-between mb-4 border-b border-neutral-8 pb-3">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-neutral-4" />
                <h2 className="text-sm font-semibold text-black">
                  Closing Soon
                </h2>
              </div>
              <Link
                href="/dealer/auctions"
                className="text-xs font-semibold text-primary hover:underline"
              >
                View all
              </Link>
            </div>
            <div className="flex gap-4 overflow-x-auto pb-2 snap-x -mx-4 px-4 md:mx-0 md:px-0">
              {closingSoon.map((a) => (
                <DiscoverCard key={a.id} auction={a} now={now} />
              ))}
            </div>
          </section>

          {/* Newest Listings — only when there's inventory beyond Closing Soon */}
          {newest.length > 0 && (
            <section className="mb-8">
              <div className="flex items-center justify-between mb-4 border-b border-neutral-8 pb-3">
                <div className="flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-neutral-4" />
                  <h2 className="text-sm font-semibold text-black">
                    Newest Listings
                  </h2>
                </div>
                <Link
                  href="/dealer/auctions"
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  View all
                </Link>
              </div>
              <div className="flex gap-4 overflow-x-auto pb-2 snap-x -mx-4 px-4 md:mx-0 md:px-0">
                {newest.map((a) => (
                  <DiscoverCard key={a.id} auction={a} now={now} />
                ))}
              </div>
            </section>
          )}
        </>
      )}

      {/* Active Auctions */}
      <section className="mb-8">
        <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
          <Gavel className="w-4 h-4 text-neutral-4" />
          <h2 className="text-sm font-semibold text-black">Active Auctions</h2>
        </div>

        {activeAuctions.length === 0 ? (
          <p className="text-sm text-neutral-4">No active bids yet. Head to <a href="/dealer/auctions" className="text-primary font-semibold hover:underline">Auctions</a> to place your first bid.</p>
        ) : (
          <div className="flex flex-col gap-4">
            {activeAuctions.map((auction) => (
              <Link
                key={auction.id}
                href={`/dealer/auctions/${auction.id}`}
                className="bg-white border border-neutral-8 p-4 md:p-5 flex flex-col md:flex-row gap-4 md:gap-5 hover:border-primary/40 hover:shadow-sm transition-all rounded-lg"
              >
                {/* Photo */}
                <div className="w-full md:w-50 h-40 bg-neutral-8 rounded-lg shrink-0 overflow-hidden flex items-center justify-center">
                  {auction.photos[0] ? (
                    <Image
                      src={auction.photos[0]}
                      alt={`${auction.brand} ${auction.model}`}
                      width={200}
                      height={160}
                      className="w-full h-full object-contain"
                    />
                  ) : (
                    <Package className="w-10 h-10 text-neutral-6" />
                  )}
                </div>

                {/* Details */}
                <div className="flex-1 flex flex-col justify-between">
                  <div>
                    <h3 className="text-base font-bold text-black mb-3">
                      {auction.brand} {auction.model}
                    </h3>

                    <div className="grid grid-cols-3 gap-3 text-sm mb-4">
                      <div>
                        <span className="text-neutral-4 text-xs uppercase tracking-wide">
                          Serial
                        </span>
                        <p className="text-black font-medium mt-0.5">
                          {auction.serial || "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-neutral-4 text-xs uppercase tracking-wide">
                          Condition
                        </span>
                        <p className="text-black font-medium mt-0.5 uppercase">
                          {auction.condition}
                        </p>
                      </div>
                      <div>
                        <span className="text-neutral-4 text-xs uppercase tracking-wide">
                          Your Bid
                        </span>
                        <p className="text-black font-bold mt-0.5">
                          {auction.myBidAmount !== null
                            ? fmt(auction.myBidAmount)
                            : "No bid"}
                        </p>
                      </div>
                    </div>

                    {/* Countdown */}
                    <div className="mb-2">
                      <div className="flex items-center justify-between text-sm mb-1.5">
                        <span className="font-medium text-countdown">
                          Time Remaining
                        </span>
                        <span className="font-bold text-countdown tabular-nums">
                          {getTimeRemaining(auction.endsAt, now)}
                        </span>
                      </div>
                      <div className="w-full h-1 bg-neutral-8 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-countdown rounded-full transition-none"
                          style={{
                            width: `${getTimeProgress(auction.createdAt, auction.endsAt, now)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Active Transactions */}
      <section className="mb-8">
        <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
          <Handshake className="w-4 h-4 text-neutral-4" />
          <h2 className="text-sm font-semibold text-black">
            Active Transactions
          </h2>
        </div>
        {activeTransactions.length === 0 ? (
          <p className="text-sm text-neutral-4">No active transactions yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {activeTransactions.map((tx) => {
              const badge = getTxBadge(tx);
              return (
                <Link
                  key={tx.id}
                  href={`/dealer/transactions/${tx.id}`}
                  className="bg-white border border-neutral-8 p-4 md:p-5 rounded-lg hover:border-primary/30 hover:shadow-sm transition-all block group"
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
                            {" "}
                            · {tx.reference}
                          </span>
                        )}
                      </p>
                      <span className={`text-xs font-semibold px-2 py-0.5 rounded-full ${badge.className}`}>
                        {badge.label}
                      </span>
                    </div>
                    <p className="text-xs text-neutral-5 mt-0.5">
                      {tx.sellerId === session?.user?.id ? "Sold" : "Won"} for{" "}
                      <span className="font-semibold text-black">
                        {fmt(tx.amount)}
                      </span>
                      {" "}
                      {tx.sellerId === session?.user?.id
                        ? <>{tx.dealerName && <>to <span className="font-semibold text-black">{tx.dealerName}</span></>}</>
                        : <>{tx.sellerName && <>from <span className="font-semibold text-black">{tx.sellerName}</span></>}</>
                      }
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
      </section>

      {/* Completed Transactions */}
      <section className="mb-8">
        <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
          <Handshake className="w-4 h-4 text-neutral-4" />
          <h2 className="text-sm font-semibold text-black">
            Completed Transactions
          </h2>
        </div>
        {completedTransactions.length === 0 ? (
          <p className="text-sm text-neutral-4">No completed transactions yet.</p>
        ) : (
          <div className="flex flex-col gap-3">
            {completedTransactions.map((tx) => (
              <Link
                key={tx.id}
                href={`/dealer/transactions/${tx.id}`}
                className="bg-white border border-neutral-8 p-4 md:p-5 rounded-lg hover:border-success/40 hover:shadow-sm transition-all block group"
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
                            {" "}
                            · {tx.reference}
                          </span>
                        )}
                      </p>
                      <span className="text-xs font-semibold text-success bg-success/10 px-2 py-0.5 rounded-full">
                        Complete
                      </span>
                    </div>
                    <p className="text-xs text-neutral-5 mt-0.5">
                      {tx.sellerId === session?.user?.id ? "Sold" : "Won"} for{" "}
                      <span className="font-semibold text-black">
                        {fmt(tx.amount)}
                      </span>
                      {" "}
                      {tx.sellerId === session?.user?.id
                        ? <>{tx.dealerName && <>to <span className="font-semibold text-black">{tx.dealerName}</span></>}</>
                        : <>{tx.sellerName && <>from <span className="font-semibold text-black">{tx.sellerName}</span></>}</>
                      }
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
        )}
      </section>

      {/* Saved Items */}
      <section className="mb-8">
        <div className="flex items-center justify-between gap-2 mb-4 border-b border-neutral-8 pb-3">
          <div className="flex items-center gap-2">
            <Heart className="w-4 h-4 text-neutral-4" />
            <h2 className="text-sm font-semibold text-black">Saved Items</h2>
          </div>
          {favourites.length > 0 && (
            <Link
              href="/dealer/inventory/wishlist"
              className="text-xs font-semibold text-primary hover:underline"
            >
              View all
            </Link>
          )}
        </div>
        {favourites.length === 0 ? (
          <p className="text-sm text-neutral-4">
            No saved items yet. Browse{" "}
            <Link
              href="/dealer/inventory/browse"
              className="text-primary font-semibold hover:underline"
            >
              inventory
            </Link>{" "}
            and tap the heart to save watches here.
          </p>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {favourites.slice(0, 6).map((f) => (
              <Link
                key={f.id}
                href={`/dealer/inventory/${f.id}`}
                className="group bg-white border border-neutral-8 rounded-lg overflow-hidden hover:border-primary/40 hover:shadow-sm transition-all"
              >
                <div className="relative w-full aspect-square bg-neutral-8 flex items-center justify-center overflow-hidden">
                  {f.photos[0] ? (
                    <Image
                      src={f.photos[0]}
                      alt={`${f.brand} ${f.model}`}
                      width={160}
                      height={160}
                      className={`w-full h-full object-contain ${
                        f.available ? "" : "opacity-40"
                      }`}
                    />
                  ) : (
                    <Package className="w-8 h-8 text-neutral-6" />
                  )}
                  {!f.available && (
                    <span className="absolute bottom-1 left-1 text-[10px] font-semibold px-1.5 py-0.5 rounded bg-black/75 text-white">
                      Unavailable
                    </span>
                  )}
                </div>
                <div className="p-2">
                  <p className="text-xs font-bold text-black truncate">
                    {f.brand} {f.model}
                  </p>
                  <p className="text-xs font-semibold text-black">
                    {f.askingPrice != null ? fmt(f.askingPrice) : "On application"}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </section>

      {/* Recent Activity */}
      <section className="mb-8">
        <div className="flex items-center gap-2 mb-4 border-b border-neutral-8 pb-3">
          <Bell className="w-4 h-4 text-neutral-4" />
          <h2 className="text-sm font-semibold text-black">Recent Activity</h2>
        </div>
        <div className="bg-white border border-neutral-8 rounded-lg px-5 py-10 text-center">
          <Bell className="w-8 h-8 text-neutral-6 mx-auto mb-3" />
          <p className="text-sm font-medium text-neutral-4">Activity feed coming soon</p>
          <p className="text-xs text-neutral-5 mt-1">Bid updates, transaction events and notifications will appear here.</p>
        </div>
      </section>
    </>
  );
}
