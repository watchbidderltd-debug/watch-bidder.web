'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Heart, Package, Store, MapPin, Search } from 'lucide-react';
import api from '@/lib/api';
import DealerVerifiedBadge from '@/components/dealer/DealerVerifiedBadge';
import FavouriteButton from '@/components/inventory/FavouriteButton';
import useFavourite from '@/components/inventory/useFavourite';
import {
  fmtGbp,
  STATUS_META,
  type FavouriteItem,
} from '@/lib/inventory';

function WishlistCard({
  item,
  onRemove,
}: {
  item: FavouriteItem;
  onRemove: () => void;
}) {
  const meta = STATUS_META[item.status];
  const favourite = useFavourite(item.id, true, (fav) => {
    if (!fav) onRemove();
  });
  return (
    <Link
      href={`/dealer/inventory/${item.id}`}
      className="group bg-white border border-neutral-8 rounded-xl overflow-hidden hover:border-primary/40 hover:shadow-sm transition-all flex flex-col"
    >
      <div className="relative w-full aspect-[4/3] bg-neutral-8 flex items-center justify-center overflow-hidden">
        <FavouriteButton {...favourite} />
        {item.photos[0] ? (
          <Image
            src={item.photos[0]}
            alt={`${item.brand} ${item.model}`}
            width={400}
            height={300}
            className={`w-full h-full object-contain ${
              item.available ? '' : 'opacity-40'
            }`}
          />
        ) : (
          <Package className="w-10 h-10 text-neutral-6" />
        )}
        {!item.available && (
          <span className="absolute bottom-2 left-2 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-black/75 text-white">
            No longer available
          </span>
        )}
      </div>
      <div className="p-4 flex flex-col gap-2 flex-1">
        <div className="flex items-start justify-between gap-2">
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
          <span
            className={`shrink-0 text-[11px] font-semibold px-2 py-0.5 rounded-full ${meta.badge}`}
          >
            {meta.label}
          </span>
        </div>
        <p className="font-bold text-black">
          {item.askingPrice != null
            ? fmtGbp(item.askingPrice)
            : 'On application'}
        </p>
        {/* Name and location already fill the line, so the badge sits under it
            rather than competing for the same row. */}
        <div className="mt-auto flex flex-col gap-1">
          <p className="text-xs text-neutral-4 flex items-center gap-1 truncate">
            <Store size={11} className="shrink-0" /> {item.dealerName}
            {item.dealerLocation && (
              <>
                <span className="text-neutral-6">·</span>
                <MapPin size={10} className="shrink-0" /> {item.dealerLocation}
              </>
            )}
          </p>
          {item.dealerVerified && (
            <div>
              <DealerVerifiedBadge size="sm" />
            </div>
          )}
        </div>
      </div>
    </Link>
  );
}

export default function WishlistPage() {
  const [items, setItems] = useState<FavouriteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');

  useEffect(() => {
    api
      .get<FavouriteItem[]>('/dealer/inventory/favourites')
      .then(({ data }) => setItems(data))
      .catch(() =>
        setFetchError('Failed to load your wishlist. Please refresh.'),
      )
      .finally(() => setLoading(false));
  }, []);

  const unavailableCount = items.filter((i) => !i.available).length;

  return (
    <div className="space-y-6">
      {/* ── Header ── */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-black">Saved</h1>
          <p className="text-sm text-neutral-4 mt-1">
            {loading
              ? 'Loading…'
              : `${items.length} saved item${items.length !== 1 ? 's' : ''}` +
                (unavailableCount > 0
                  ? ` · ${unavailableCount} no longer available`
                  : '')}
          </p>
        </div>
        <Link
          href="/dealer/inventory/browse"
          className="flex items-center gap-1.5 px-3 py-2 rounded-lg border border-neutral-7 bg-white text-sm font-semibold text-neutral-3 hover:border-neutral-5 transition-colors shrink-0"
        >
          <Search size={15} /> Browse inventory
        </Link>
      </div>

      {fetchError && (
        <div className="rounded-xl border border-error/20 bg-error/5 px-6 py-4 text-sm text-error">
          {fetchError}
        </div>
      )}

      {/* ── Loading ── */}
      {loading && (
        <div className="flex items-center justify-center py-32">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      )}

      {/* ── Empty ── */}
      {!loading && !fetchError && items.length === 0 && (
        <div className="text-center py-16">
          <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
            <Heart className="w-7 h-7 text-neutral-5" />
          </div>
          <p className="text-base font-semibold text-black mb-1">
            No saved items yet
          </p>
          <p className="text-sm text-neutral-4 mb-4">
            Tap the heart on any item to save it here for later.
          </p>
          <Link
            href="/dealer/inventory/browse"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors"
          >
            <Search size={15} /> Browse inventory
          </Link>
        </div>
      )}

      {/* ── Grid ── */}
      {!loading && items.length > 0 && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {items.map((item) => (
            <WishlistCard
              key={item.id}
              item={item}
              onRemove={() =>
                setItems((prev) => prev.filter((i) => i.id !== item.id))
              }
            />
          ))}
        </div>
      )}
    </div>
  );
}
