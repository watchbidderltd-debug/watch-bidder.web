'use client';

import Link from 'next/link';
import Image from 'next/image';
import { Package, Store } from 'lucide-react';
import DealerVerifiedBadge from '@/components/dealer/DealerVerifiedBadge';
import FavouriteButton from '@/components/inventory/FavouriteButton';
import useFavourite from '@/components/inventory/useFavourite';
import useSimilarItems from '@/components/inventory/useSimilarItems';
import ListingInterestBadge from '@/components/listing/ListingInterestBadge';
import { fmtGbp, type InventoryItemWithDealer } from '@/lib/inventory';

/**
 * The discovery module (slot 9) on the inventory listing page: a horizontal row
 * of comparable stock, so a dealer who is not interested in this piece has
 * somewhere to go other than the back button.
 *
 * Which items appear, in what order, and whether there are enough of them to
 * bother showing are all decided by the backend rule (similar-items.ts). This
 * component only renders what it is handed.
 */

// A narrower ItemCard for the scroller. Defined here rather than shared with
// the browse grid on purpose — every surface in this app owns its card variant
// (ItemCard, WishlistCard, DiscoverCard, RecentlyViewedCard), and the fixed
// width and tighter padding are what make a row card a row card.
function SimilarItemCard({ item }: { item: InventoryItemWithDealer }) {
  const favourite = useFavourite(item.id, item.favourited ?? false);
  return (
    <Link
      href={`/dealer/inventory/${item.id}`}
      className="group w-56 shrink-0 snap-start bg-white border border-neutral-8 rounded-xl overflow-hidden hover:border-primary/40 hover:shadow-sm transition-all flex flex-col"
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
      <div className="p-3 flex flex-col gap-2 flex-1">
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
        <p className="text-sm font-bold text-black mt-auto">
          {item.askingPrice != null
            ? fmtGbp(item.askingPrice)
            : 'On application'}
        </p>
        <p className="text-xs text-neutral-4 flex items-center gap-1 min-w-0">
          <Store size={11} className="shrink-0" />
          <span className="truncate">{item.dealerName}</span>
          {item.dealerVerified && <DealerVerifiedBadge size="sm" />}
        </p>
      </div>
    </Link>
  );
}

export default function SimilarItems({ itemId }: { itemId: string }) {
  const { items, loading } = useSimilarItems(itemId);

  // No heading while loading: the row may turn out to have too few matches to
  // show at all, and a "Similar items" title that then disappears is a promise
  // we did not keep. The spinner is the one the rest of the app uses, in a
  // row-sized well rather than the usual page-sized py-32.
  if (loading) {
    return (
      <div className="flex items-center justify-center py-10">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  // Returning null emits no DOM node, so the layout's `space-y-6` does not leave
  // a gap where the section would have been — see the slot contract in
  // ListingPageLayout.
  if (items.length === 0) return null;

  return (
    <section>
      <div className="flex items-center justify-between mb-4 border-b border-neutral-8 pb-3">
        <h2 className="text-sm font-semibold text-black">Similar items</h2>
        <Link
          href="/dealer/inventory/browse"
          className="text-xs font-semibold text-primary hover:underline"
        >
          Browse all
        </Link>
      </div>
      {/*
        Full-bleed scroller, the idiom ListingPageLayout documents for this slot.
        overscroll-x-contain is what stops a flick at either end of the row from
        turning into a page scroll.
      */}
      <div className="flex gap-4 overflow-x-auto overscroll-x-contain pb-2 snap-x -mx-4 px-4 md:mx-0 md:px-0">
        {items.map((item) => (
          <SimilarItemCard key={item.id} item={item} />
        ))}
      </div>
    </section>
  );
}
