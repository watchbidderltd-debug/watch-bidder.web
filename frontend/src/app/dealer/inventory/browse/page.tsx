'use client';

import { Suspense, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import {
  Search,
  Package,
  Store,
  MapPin,
  ArrowLeft,
  ArrowRight,
  Heart,
} from 'lucide-react';
import api from '@/lib/api';
import { listingRefHref, parseListingRef } from '@/lib/listing-ref';
import DealerVerifiedBadge from '@/components/dealer/DealerVerifiedBadge';
import FavouriteButton from '@/components/inventory/FavouriteButton';
import useFavourite from '@/components/inventory/useFavourite';
import ListingInterestBadge from '@/components/listing/ListingInterestBadge';
import {
  fmtGbp,
  type InventoryItem,
  type InventoryItemWithDealer,
  type DealerStorefront,
} from '@/lib/inventory';

type Card = InventoryItem & {
  dealerName?: string;
  dealerLocation?: string | null;
  // Absent on the storefront grid, where every item shares one owner and the
  // badge sits in the header instead.
  dealerVerified?: boolean;
  favourited?: boolean;
  // Null or absent means render nothing — the backend withholds counts below
  // the admin threshold, so there is no low number here to hide.
  recentInterest?: number | null;
};

function ItemCard({ item }: { item: Card }) {
  const favourite = useFavourite(item.id, item.favourited ?? false);
  return (
    <Link
      href={`/dealer/inventory/${item.id}`}
      className="group bg-white border border-neutral-8 rounded-xl overflow-hidden hover:border-primary/40 hover:shadow-sm transition-all flex flex-col"
    >
      <div className="relative w-full aspect-[4/3] bg-neutral-8 flex items-center justify-center overflow-hidden">
        {item.recentInterest != null && (
          <ListingInterestBadge count={item.recentInterest} />
        )}
        <FavouriteButton {...favourite} />
        {item.photos[0] ? (
          <Image
            src={item.photos[0]}
            alt={`${item.brand} ${item.model}`}
            width={400}
            height={300}
            className="w-full h-full object-contain"
          />
        ) : (
          <Package className="w-10 h-10 text-neutral-6" />
        )}
      </div>
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="min-w-0">
          <h3 className="text-sm font-bold text-black leading-tight truncate">
            {item.brand} {item.model}
          </h3>
          {item.reference && (
            <p className="text-xs text-neutral-5 mt-0.5 truncate">
              {item.reference}
            </p>
          )}
        </div>
        <p className="font-bold text-black mt-auto">
          {item.askingPrice != null
            ? fmtGbp(item.askingPrice)
            : 'On application'}
        </p>
        {item.dealerName && (
          <p className="text-xs text-neutral-4 flex items-center gap-1 min-w-0">
            <Store size={11} className="shrink-0" />
            <span className="truncate">{item.dealerName}</span>
            {item.dealerVerified && <DealerVerifiedBadge size="sm" />}
          </p>
        )}
      </div>
    </Link>
  );
}

function BrowseInner() {
  const searchParams = useSearchParams();
  const dealerId = searchParams.get('dealer');
  // The listing this storefront was opened from, if any. parseListingRef does
  // the validating — these params are as attacker-controllable as any query
  // string, and it already rejects an unknown kind or a missing id and caps the
  // label. Inert to the fetch below, which keys off `dealer` alone.
  const backRef = parseListingRef(searchParams);

  const [items, setItems] = useState<Card[]>([]);
  const [storefront, setStorefront] = useState<DealerStorefront | null>(null);
  // `loadedFor` lags `dealerId` until that view's fetch settles — loading is
  // derived from the gap, so the effect never calls setState synchronously.
  const [loadedFor, setLoadedFor] = useState<string | null | undefined>(
    undefined,
  );
  const [fetchError, setFetchError] = useState('');
  const [search, setSearch] = useState('');

  const loading = loadedFor !== dealerId;

  useEffect(() => {
    let active = true;
    const settle = () => {
      if (active) setLoadedFor(dealerId);
    };
    if (dealerId) {
      api
        .get<DealerStorefront>(`/dealer/inventory/dealer/${dealerId}`)
        .then(({ data }) => {
          if (!active) return;
          setStorefront(data);
          setItems(data.items);
          setFetchError('');
        })
        .catch(() => active && setFetchError('Failed to load this storefront.'))
        .finally(settle);
    } else {
      api
        .get<InventoryItemWithDealer[]>('/dealer/inventory/browse')
        .then(({ data }) => {
          if (!active) return;
          setStorefront(null);
          setItems(data);
          setFetchError('');
        })
        .catch(
          () =>
            active && setFetchError('Failed to load inventory. Please refresh.'),
        )
        .finally(settle);
    }
    return () => {
      active = false;
    };
  }, [dealerId]);

  const filtered = useMemo(() => {
    if (!search.trim()) return items;
    const s = search.toLowerCase();
    return items.filter((i) =>
      `${i.brand} ${i.model} ${i.reference}`.toLowerCase().includes(s),
    );
  }, [items, search]);

  return (
    <div className="space-y-6">
      {/* header */}
      {storefront ? (
        <div>
          <Link
            href={backRef ? listingRefHref(backRef) : '/dealer/inventory/browse'}
            className="inline-flex items-center gap-1.5 max-w-full text-sm font-semibold text-neutral-4 hover:text-black transition-colors mb-4"
          >
            <ArrowLeft size={16} className="shrink-0" />
            {/* truncate has to sit on the text itself: on the flex parent the
                ellipsis never renders, it just clips mid-word. Labels run to
                120 chars and this has to survive a 375px screen. */}
            <span className="truncate">
              {backRef ? `Back to ${backRef.label}` : 'All inventory'}
            </span>
          </Link>
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
              <Store className="w-6 h-6 text-primary" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl font-bold text-black">
                  {storefront.dealerName}
                </h1>
                {storefront.dealerVerified && <DealerVerifiedBadge size="sm" />}
              </div>
              {storefront.dealerLocation && (
                <p className="text-sm text-neutral-4 flex items-center gap-1">
                  <MapPin size={13} /> {storefront.dealerLocation}
                </p>
              )}
              <Link
                href={`/dealer/directory/${dealerId}`}
                className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline mt-1"
              >
                View dealer profile <ArrowRight size={14} />
              </Link>
            </div>
          </div>
        </div>
      ) : (
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-black">Browse Inventory</h1>
            <p className="text-sm text-neutral-4 mt-1">
              Watches available now from other dealers.
            </p>
          </div>
          <Link
            href="/dealer/inventory/wishlist"
            className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-7 bg-white text-sm font-semibold text-neutral-3 hover:border-neutral-5 transition-colors shrink-0"
          >
            <Heart size={15} /> Saved
          </Link>
        </div>
      )}

      {/* search */}
      <div className="relative">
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

      {fetchError && (
        <div className="rounded-xl border border-error/20 bg-error/5 px-6 py-4 text-sm text-error">
          {fetchError}
        </div>
      )}

      {loading && (
        <div className="flex items-center justify-center py-32">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {!loading && !fetchError && filtered.length === 0 && (
        <div className="text-center py-16">
          <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
            <Package className="w-7 h-7 text-neutral-5" />
          </div>
          <p className="text-base font-semibold text-black mb-1">
            {items.length === 0
              ? storefront
                ? 'No items available from this dealer'
                : 'No inventory available yet'
              : 'No items match your search'}
          </p>
          <p className="text-sm text-neutral-4">
            {items.length === 0
              ? 'Check back soon — dealers list stock regularly.'
              : 'Try a different search term.'}
          </p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((item) => (
            <ItemCard key={item.id} item={item} />
          ))}
        </div>
      )}
    </div>
  );
}

export default function BrowseInventoryPage() {
  return (
    <Suspense fallback={null}>
      <BrowseInner />
    </Suspense>
  );
}
