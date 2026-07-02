"use client";

import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Search,
  SlidersHorizontal,
  X,
  LayoutList,
  LayoutGrid,
  Package,
  Tag,
} from 'lucide-react';
import api from '@/lib/api';

// ── Types ──────────────────────────────────────────────────────────────────

interface DealerAuction {
  id: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  hasBox: boolean;
  hasPapers: boolean;
  endsAt: string;
  createdAt: string;
  photos: string[];
  fulfilmentShip: boolean;
  fulfilmentMeetup: boolean;
  myBidAmount: number | null;
  isOwnListing?: boolean;
  expectedPrice?: number | null;
}

type TabKey = 'seller' | 'dealer' | 'mine';
type SortKey = 'ending_soon' | 'newest';
type ViewMode = 'list' | 'card';

interface MyListing {
  id: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  condition: string;
  endsAt: string;
  createdAt: string;
  photos: string[];
  status: string;
  bidCount: number;
}

// ── Helpers ─────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 0,
  }).format(n);

function useNow() {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function getTimeRemaining(endsAt: string, now: number) {
  const diff = new Date(endsAt).getTime() - now;
  if (diff <= 0) return 'Ended';
  const h = Math.floor(diff / 3600000);
  const m = Math.floor((diff / 60000) % 60);
  const s = Math.floor((diff / 1000) % 60);
  return `${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
}

function getTimeProgress(createdAt: string, endsAt: string, now: number) {
  const start = new Date(createdAt).getTime();
  const end = new Date(endsAt).getTime();
  const elapsed = now - start;
  return Math.min(100, Math.max(0, (elapsed / (end - start)) * 100));
}


const SELECT_CLS =
  'w-full appearance-none bg-neutral-9 border border-neutral-7 rounded-lg pl-3 pr-8 py-2 text-sm text-black focus:outline-none focus:border-primary bg-[url(\'data:image/svg+xml;charset=utf-8,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%20width%3D%2216%22%20height%3D%2216%22%20viewBox%3D%220%200%2024%2024%22%20fill%3D%22none%22%20stroke%3D%22%236D7580%22%20stroke-width%3D%222%22%20stroke-linecap%3D%22round%22%20stroke-linejoin%3D%22round%22%3E%3Cpath%20d%3D%22m6%209%206%206%206-6%22%2F%3E%3C%2Fsvg%3E\')] bg-[length:16px] bg-[right_8px_center] bg-no-repeat';

// ── Watch image ─────────────────────────────────────────────────────────────

function WatchThumb({
  photos,
  size,
}: {
  photos: string[];
  size: 'list' | 'card';
}) {
  const cls =
    size === 'list'
      ? 'w-full md:w-[240px] h-[180px] shrink-0 rounded-lg overflow-hidden bg-neutral-8 flex items-center justify-center'
      : 'w-full aspect-[4/3] rounded-lg overflow-hidden bg-neutral-8 flex items-center justify-center';

  return (
    <div className={cls}>
      {photos[0] ? (
        <Image
          src={photos[0]}
          alt="Watch"
          width={size === 'list' ? 200 : 400}
          height={size === 'list' ? 150 : 300}
          className="w-full h-full object-contain"
        />
      ) : (
        <Package className="w-10 h-10 text-neutral-6" />
      )}
    </div>
  );
}

// ── Countdown bar ────────────────────────────────────────────────────────────

function CountdownBar({
  auction,
  now,
}: {
  auction: DealerAuction;
  now: number;
}) {
  return (
    <div>
      <div className="flex items-center justify-between mb-1.5">
        <span className="text-sm font-medium text-countdown">
          Time Remaining
        </span>
        <span className="text-sm font-bold tabular-nums text-countdown">
          {getTimeRemaining(auction.endsAt, now)}
        </span>
      </div>
      <div className="w-full h-1 bg-neutral-8 rounded-full overflow-hidden">
        <div
          className="h-full rounded-full bg-countdown"
          style={{
            width: `${100 - getTimeProgress(auction.createdAt, auction.endsAt, now)}%`,
          }}
        />
      </div>
    </div>
  );
}

// ── List row ─────────────────────────────────────────────────────────────────

function ListRow({
  auction,
  now,
}: {
  auction: DealerAuction;
  now: number;
}) {
  return (
    <Link
      href={`/dealer/auctions/${auction.id}`}
      className="group bg-white border border-neutral-8 p-4 md:p-5 flex flex-col md:flex-row gap-4 md:gap-5 hover:border-primary/40 hover:shadow-sm transition-all"
    >
      <WatchThumb photos={auction.photos} size="list" />

      <div className="flex-1 flex flex-col justify-between min-w-0">
        <div>
          <div className="mb-3 flex items-center gap-2 flex-wrap">
            <h3 className="text-base font-bold text-black">
              {auction.brand} {auction.model}
            </h3>
            {auction.isOwnListing && (
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-primary/10 text-primary px-2 py-0.5 rounded-full">
                <Tag size={10} /> Your listing
              </span>
            )}
          </div>

          {/* meta grid */}
          <div className="grid grid-cols-3 gap-3 text-sm mb-4">
            <div>
              <span className="text-neutral-4 text-xs uppercase tracking-wide">Serial</span>
              <p className="text-black font-medium mt-0.5">{auction.serial || '—'}</p>
            </div>
            <div>
              <span className="text-neutral-4 text-xs uppercase tracking-wide">Condition</span>
              <p className="text-black font-medium mt-0.5 uppercase">{auction.condition}</p>
            </div>
            <div>
              <span className="text-neutral-4 text-xs uppercase tracking-wide">Your Bid</span>
              <p className="text-black font-bold mt-0.5">
                {auction.isOwnListing
                  ? '—'
                  : auction.myBidAmount != null
                    ? fmt(auction.myBidAmount)
                    : 'No bid'}
              </p>
            </div>
          </div>

          {auction.expectedPrice != null && auction.expectedPrice > 0 && (
            <p className="text-sm mb-4">
              <span className="text-neutral-4 text-xs uppercase tracking-wide">
                Guide
              </span>{' '}
              <span className="text-black font-bold">
                {fmt(auction.expectedPrice)}
              </span>
            </p>
          )}

          <CountdownBar auction={auction} now={now} />
        </div>
      </div>
    </Link>
  );
}

// ── Card ─────────────────────────────────────────────────────────────────────

function AuctionCard({
  auction,
  now,
}: {
  auction: DealerAuction;
  now: number;
}) {
  return (
    <Link
      href={`/dealer/auctions/${auction.id}`}
      className="group bg-white border border-neutral-8 rounded-xl overflow-hidden hover:border-primary/40 hover:shadow-sm transition-all flex flex-col"
    >
      <WatchThumb photos={auction.photos} size="card" />

      <div className="p-4 flex flex-col gap-3 flex-1">
        {/* title + bid badge */}
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-black leading-tight truncate">
              {auction.brand} {auction.model}
            </h3>
            {auction.reference && (
              <p className="text-xs text-neutral-5 mt-0.5 truncate">{auction.reference}</p>
            )}
          </div>
          {auction.myBidAmount != null && (
            <span className="shrink-0 inline-flex items-center gap-1 bg-primary/10 text-primary text-[11px] font-semibold px-2 py-1 rounded-full">
              <Package className="w-3 h-3" />
              {fmt(auction.myBidAmount)}
            </span>
          )}
        </div>

        {/* meta */}
        <div className="text-sm">
          <p className="text-[11px] text-neutral-5 uppercase tracking-wide font-medium">Condition</p>
          <p className="font-semibold text-black capitalize">{auction.condition}</p>
        </div>

        {auction.expectedPrice != null && auction.expectedPrice > 0 && (
          <div className="text-sm">
            <p className="text-[11px] text-neutral-5 uppercase tracking-wide font-medium">Guide Price</p>
            <p className="font-bold text-black">{fmt(auction.expectedPrice)}</p>
          </div>
        )}

        {/* countdown — pushed to bottom */}
        <div className="mt-auto">
          <CountdownBar auction={auction} now={now} />
        </div>
      </div>
    </Link>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function DealerAuctionsPage() {
  const now = useNow();
  const searchParams = useSearchParams();

  const [tab, setTab] = useState<TabKey>(() => {
    const param = searchParams.get('tab');
    if (param === 'dealer') return 'dealer';
    if (param === 'mine') return 'mine';
    return 'seller';
  });

  const [sellerAuctions, setSellerAuctions] = useState<DealerAuction[]>([]);
  const [dealerAuctions, setDealerAuctions] = useState<DealerAuction[]>([]);
  const [myListings, setMyListings] = useState<MyListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  // view persisted in localStorage
  const [view, setView] = useState<ViewMode>('list');
  useEffect(() => {
    const saved = localStorage.getItem('dealer-auctions-view');
    if (saved === 'card' || saved === 'list') setView(saved);
  }, []);
  const switchView = (v: ViewMode) => {
    setView(v);
    localStorage.setItem('dealer-auctions-view', v);
  };

  // filters
  const [search, setSearch] = useState('');
  const [brand, setBrand] = useState('All');
  const [condition, setCondition] = useState('All');
  const [timeFilter, setTimeFilter] = useState('All');
  const [bidStatus, setBidStatus] = useState('All');
  const [sortBy, setSortBy] = useState<SortKey>('ending_soon');
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    Promise.all([
      api.get<DealerAuction[]>('/dealer/auctions'),
      api.get<DealerAuction[]>('/dealer/listings'),
      api.get<MyListing[]>('/dealer/my-listings'),
    ])
      .then(([sRes, dRes, mRes]) => {
        setSellerAuctions(sRes.data);
        setDealerAuctions(dRes.data);
        setMyListings(mRes.data);
      })
      .catch(() => setFetchError('Failed to load auctions. Please refresh.'))
      .finally(() => setLoading(false));
  }, []);

  const auctions = tab === 'mine' ? [] : tab === 'seller' ? sellerAuctions : dealerAuctions;

  const availableBrands = useMemo(() => {
    const brands = [...new Set(auctions.map((a) => a.brand).filter(Boolean))].sort();
    return ['All', ...brands];
  }, [auctions]);

  const filtered = useMemo(() => {
    let res = [...auctions];

    if (search.trim()) {
      const s = search.toLowerCase();
      res = res.filter((a) =>
        `${a.brand} ${a.model} ${a.reference} ${a.serial}`.toLowerCase().includes(s),
      );
    }
    if (brand !== 'All') res = res.filter((a) => a.brand === brand);
    if (condition !== 'All') res = res.filter((a) => a.condition === condition);
    if (timeFilter !== 'All') {
      res = res.filter((a) => {
        const diff = new Date(a.endsAt).getTime() - now;
        if (timeFilter === '<1h') return diff > 0 && diff < 3600000;
        if (timeFilter === '<6h') return diff > 0 && diff < 21600000;
        if (timeFilter === '<24h') return diff > 0 && diff < 86400000;
        if (timeFilter === '>24h') return diff > 86400000;
        return true;
      });
    }
    if (bidStatus === 'bid') res = res.filter((a) => a.myBidAmount != null);
    if (bidStatus === 'no_bid') res = res.filter((a) => a.myBidAmount == null);

    switch (sortBy) {
      case 'ending_soon':
        res.sort((a, b) => new Date(a.endsAt).getTime() - new Date(b.endsAt).getTime());
        break;
      case 'newest':
        res.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
        break;
    }

    return res;
  }, [auctions, search, brand, condition, timeFilter, bidStatus, sortBy, now]);

  const activeFilterCount = [
    brand !== 'All',
    condition !== 'All',
    timeFilter !== 'All',
    bidStatus !== 'All',
  ].filter(Boolean).length;

  const clearFilters = () => {
    setBrand('All');
    setCondition('All');
    setTimeFilter('All');
    setBidStatus('All');
    setSearch('');
  };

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
    <div className="space-y-6">

      {/* ── Tabs ── */}
      <div className="flex gap-1 bg-neutral-9 border border-neutral-8 rounded-xl p-1 w-fit">
        <button
          onClick={() => setTab('seller')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            tab === 'seller' ? 'bg-white text-black shadow-sm' : 'text-neutral-4 hover:text-black'
          }`}
        >
          Public Auctions
        </button>
        <button
          onClick={() => setTab('dealer')}
          className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            tab === 'dealer' ? 'bg-white text-black shadow-sm' : 'text-neutral-4 hover:text-black'
          }`}
        >
          <Tag size={13} />
          Dealer Auctions
        </button>
        <button
          onClick={() => setTab('mine')}
          className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${
            tab === 'mine' ? 'bg-white text-black shadow-sm' : 'text-neutral-4 hover:text-black'
          }`}
        >
          My Listings
        </button>
      </div>

      {/* ── Header ── */}
      <div className="flex flex-col gap-3">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-black">
              {tab === 'seller' ? 'Public Auctions' : tab === 'dealer' ? 'Dealer Auctions' : 'My Listings'}
            </h1>
            <p className="text-sm text-neutral-4 mt-1">
              {tab === 'mine'
                ? `${myListings.length} listing${myListings.length !== 1 ? 's' : ''}`
                : `${filtered.length} of ${auctions.length} auction${auctions.length !== 1 ? 's' : ''}`}
            </p>
          </div>

          {/* filter + view toggles */}
          <div className="flex items-center gap-2 shrink-0">
            {tab !== 'mine' && (
              <button
                onClick={() => setShowFilters((v) => !v)}
                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg border text-sm font-medium transition-colors ${
                  showFilters || activeFilterCount > 0
                    ? 'bg-primary text-white border-primary'
                    : 'bg-white text-neutral-3 border-neutral-7 hover:border-neutral-5'
                }`}
              >
                <SlidersHorizontal size={14} />
                Filters
                {activeFilterCount > 0 && (
                  <span className="ml-0.5 w-5 h-5 rounded-full bg-white/20 text-[11px] font-bold flex items-center justify-center">
                    {activeFilterCount}
                  </span>
                )}
              </button>
            )}

            <div className="flex items-center bg-white border border-neutral-7 rounded-lg overflow-hidden">
              <button
                onClick={() => switchView('list')}
                className={`p-2 transition-colors ${view === 'list' ? 'bg-primary text-white' : 'text-neutral-4 hover:text-black'}`}
                title="List view"
              >
                <LayoutList size={16} />
              </button>
              <button
                onClick={() => switchView('card')}
                className={`p-2 transition-colors ${view === 'card' ? 'bg-primary text-white' : 'text-neutral-4 hover:text-black'}`}
                title="Card view"
              >
                <LayoutGrid size={16} />
              </button>
            </div>
          </div>
        </div>

        {/* search — hidden on My Listings tab */}
        <div className={`relative ${tab === 'mine' ? 'hidden' : ''}`}>
          <Search
            size={15}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-5"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Brand, model, ref…"
            className="w-full bg-white border border-neutral-7 rounded-lg pl-9 pr-4 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:border-primary"
          />
        </div>
      </div>

      {/* ── Filter bar ── */}
      {tab !== 'mine' && showFilters && (
        <div className="bg-white border border-neutral-8 rounded-xl p-4">
          <div className="flex items-center justify-between mb-3 pb-3 border-b border-neutral-8">
            <span className="text-xs text-neutral-4">
              {activeFilterCount > 0
                ? `${activeFilterCount} filter${activeFilterCount !== 1 ? 's' : ''} active`
                : 'No filters applied'}
            </span>
            {activeFilterCount > 0 && (
              <button
                onClick={clearFilters}
                className="flex items-center gap-1 text-xs font-semibold text-error hover:text-error/80 transition-colors"
              >
                <X size={12} /> Clear all
              </button>
            )}
          </div>
          <div className="flex flex-wrap gap-3">
            <div className="flex-1 min-w-32.5">
              <label className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium block mb-1">
                Brand
              </label>
              <select value={brand} onChange={(e) => setBrand(e.target.value)} className={SELECT_CLS}>
                {availableBrands.map((b) => (
                  <option key={b} value={b}>{b}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-32.5">
              <label className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium block mb-1">
                Condition
              </label>
              <select value={condition} onChange={(e) => setCondition(e.target.value)} className={SELECT_CLS}>
                {['All', 'Excellent', 'Good', 'Fair', 'Poor'].map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div className="flex-1 min-w-32.5">
              <label className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium block mb-1">
                Time Left
              </label>
              <select value={timeFilter} onChange={(e) => setTimeFilter(e.target.value)} className={SELECT_CLS}>
                <option value="All">All</option>
                <option value="<1h">Under 1 hour</option>
                <option value="<6h">Under 6 hours</option>
                <option value="<24h">Under 24 hours</option>
                <option value=">24h">Over 24 hours</option>
              </select>
            </div>
            <div className="flex-1 min-w-32.5">
              <label className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium block mb-1">
                My Bids
              </label>
              <select value={bidStatus} onChange={(e) => setBidStatus(e.target.value)} className={SELECT_CLS}>
                <option value="All">All</option>
                <option value="bid">Bid placed</option>
                <option value="no_bid">No bid</option>
              </select>
            </div>
            <div className="flex-1 min-w-32.5">
              <label className="text-[11px] text-neutral-4 uppercase tracking-wide font-medium block mb-1">
                Sort By
              </label>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value as SortKey)}
                className={SELECT_CLS}
              >
                <option value="ending_soon">Ending Soon</option>
                <option value="newest">Newest First</option>
              </select>
            </div>
          </div>
        </div>
      )}

      {/* ── My Listings tab ── */}
      {tab === 'mine' && (
        myListings.length === 0 ? (
          <div className="text-center py-16">
            <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
              <Tag className="w-7 h-7 text-neutral-5" />
            </div>
            <p className="text-base font-semibold text-black mb-1">No dealer listings yet</p>
            <p className="text-sm text-neutral-4 mb-4">
              Use the &quot;List for dealers&quot; button on your dashboard to create one.
            </p>
          </div>
        ) : view === 'list' ? (
          <div className="flex flex-col gap-3">
            {myListings.map((listing) => {
              const timeMs = new Date(listing.endsAt).getTime() - now;
              const isEnded = listing.status !== 'active' || timeMs <= 0;
              return (
                <Link
                  key={listing.id}
                  href={`/dealer/auctions/${listing.id}`}
                  className="group bg-white border border-neutral-8 p-4 md:p-5 flex flex-col md:flex-row gap-4 md:gap-5 hover:border-primary/40 hover:shadow-sm transition-all rounded-lg"
                >
                  <WatchThumb photos={listing.photos} size="list" />
                  <div className="flex-1 flex flex-col justify-between min-w-0">
                    <div>
                      <div className="flex items-center gap-2 mb-3 flex-wrap">
                        <h3 className="text-base font-bold text-black">
                          {listing.brand} {listing.model}
                        </h3>
                        <span className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                          isEnded ? 'bg-neutral-8 text-neutral-4' : 'bg-success/10 text-success'
                        }`}>
                          {isEnded ? 'Ended' : 'Live'}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-3 text-sm mb-4">
                        <div>
                          <span className="text-neutral-4 text-xs uppercase tracking-wide">Serial</span>
                          <p className="text-black font-medium mt-0.5">{listing.serial || '—'}</p>
                        </div>
                        <div>
                          <span className="text-neutral-4 text-xs uppercase tracking-wide">Condition</span>
                          <p className="text-black font-medium mt-0.5 uppercase">{listing.condition}</p>
                        </div>
                        <div>
                          <span className="text-neutral-4 text-xs uppercase tracking-wide">Bids</span>
                          <p className="text-black font-bold mt-0.5">{listing.bidCount}</p>
                        </div>
                      </div>
                      {!isEnded && (
                        <CountdownBar
                          auction={{ ...listing, myBidAmount: null, year: '', hasBox: false, hasPapers: false, fulfilmentShip: false, fulfilmentMeetup: false }}
                          now={now}
                        />
                      )}
                    </div>
                  </div>
                </Link>
              );
            })}
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {myListings.map((listing) => {
              const timeMs = new Date(listing.endsAt).getTime() - now;
              const isEnded = listing.status !== 'active' || timeMs <= 0;
              return (
                <Link
                  key={listing.id}
                  href={`/dealer/auctions/${listing.id}`}
                  className="group bg-white border border-neutral-8 rounded-xl overflow-hidden hover:border-primary/40 hover:shadow-sm transition-all flex flex-col"
                >
                  <WatchThumb photos={listing.photos} size="card" />
                  <div className="p-4 flex flex-col gap-3 flex-1">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-black leading-tight truncate">
                          {listing.brand} {listing.model}
                        </h3>
                        {listing.reference && (
                          <p className="text-xs text-neutral-5 mt-0.5 truncate">{listing.reference}</p>
                        )}
                      </div>
                      <span className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        isEnded ? 'bg-neutral-8 text-neutral-4' : 'bg-success/10 text-success'
                      }`}>
                        {isEnded ? 'Ended' : 'Live'}
                      </span>
                    </div>
                    <div className="text-sm">
                      <p className="text-[11px] text-neutral-5 uppercase tracking-wide font-medium">Condition</p>
                      <p className="font-semibold text-black capitalize">{listing.condition}</p>
                    </div>
                    <div className="text-sm">
                      <p className="text-[11px] text-neutral-5 uppercase tracking-wide font-medium">Bids</p>
                      <p className="font-bold text-black">{listing.bidCount}</p>
                    </div>
                    {!isEnded && (
                      <div className="mt-auto">
                        <CountdownBar
                          auction={{ ...listing, myBidAmount: null, year: '', hasBox: false, hasPapers: false, fulfilmentShip: false, fulfilmentMeetup: false }}
                          now={now}
                        />
                      </div>
                    )}
                  </div>
                </Link>
              );
            })}
          </div>
        )
      )}

      {/* ── Empty state (seller/dealer tabs) ── */}
      {tab !== 'mine' && filtered.length === 0 && (
        <div className="text-center py-16">
          <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
            <Package className="w-7 h-7 text-neutral-5" />
          </div>
          <p className="text-base font-semibold text-black mb-1">
            {auctions.length === 0 ? 'No auctions available' : 'No auctions match your filters'}
          </p>
          <p className="text-sm text-neutral-4 mb-4">
            {auctions.length === 0
              ? 'Check back soon — new watches are listed daily.'
              : 'Try adjusting your search or filters.'}
          </p>
          {activeFilterCount > 0 && (
            <button
              onClick={clearFilters}
              className="text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
            >
              Clear filters
            </button>
          )}
        </div>
      )}

      {/* ── List view ── */}
      {tab !== 'mine' && view === 'list' && filtered.length > 0 && (
        <div className="flex flex-col gap-3">
          {filtered.map((auction) => (
            <ListRow key={auction.id} auction={auction} now={now} />
          ))}
        </div>
      )}

      {/* ── Card view ── */}
      {tab !== 'mine' && view === 'card' && filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((auction) => (
            <AuctionCard key={auction.id} auction={auction} now={now} />
          ))}
        </div>
      )}

    </div>
  );
}
