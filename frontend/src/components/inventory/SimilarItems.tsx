'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, Package, Store } from 'lucide-react';
import DealerVerifiedBadge from '@/components/dealer/DealerVerifiedBadge';
import FavouriteButton from '@/components/inventory/FavouriteButton';
import useFavourite from '@/components/inventory/useFavourite';
import useSimilarItems, {
  type SimilarSource,
} from '@/components/inventory/useSimilarItems';
import ListingInterestBadge from '@/components/listing/ListingInterestBadge';
import { fmtGbp, type InventoryItemWithDealer } from '@/lib/inventory';

/**
 * The discovery module (slot 9) on the inventory and auction listing pages: a
 * horizontal row of comparable stock, so a dealer who is not interested in this
 * piece has somewhere to go other than the back button.
 *
 * Which items appear, in what order, and whether there are enough of them to
 * bother showing are all decided by the backend rule (similar-items.ts). This
 * component only renders what it is handed.
 *
 * Both surfaces are handed available dealer inventory, so the card below needs
 * no variant — an auction's row still links to inventory listings.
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

// Arrow styling is lifted verbatim from ListingGallery so the two horizontal
// scrollers on this page look like the same control.
const ARROW =
  'absolute top-1/2 -translate-y-1/2 z-10 w-9 h-9 rounded-full bg-white/90 border border-neutral-8 shadow-sm flex items-center justify-center text-neutral-2 hover:bg-white hover:text-black transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

export default function SimilarItems({
  itemId,
  source = 'inventory',
}: {
  itemId: string;
  /** Which listing the comparables are drawn for — an inventory item or an
      auction. Both draw from inventory; see useSimilarItems. */
  source?: SimilarSource;
}) {
  const { items, loading } = useSimilarItems(itemId, source);
  const rowRef = useRef<HTMLDivElement>(null);
  const [canLeft, setCanLeft] = useState(false);
  const [canRight, setCanRight] = useState(false);

  // The scroll handler is the ONLY writer of these two flags; `go()` merely
  // commands a scroll. Same discipline as ListingGallery — one writer plus one
  // commander is why there is no is-this-scroll-programmatic flag here.
  const sync = useCallback(() => {
    const el = rowRef.current;
    if (!el) return;
    // A pixel of tolerance: fractional device pixel ratios leave scrollLeft a
    // hair short of the maximum, which would strand the right arrow enabled
    // with nothing left to scroll to.
    setCanLeft(el.scrollLeft > 1);
    setCanRight(el.scrollLeft < el.scrollWidth - el.clientWidth - 1);
  }, []);

  // The timeout is what actually establishes the initial state; the observer
  // only keeps it honest when the viewport changes. Do not collapse the two:
  // ResizeObserver's initial-observe callback is not dependable (it does not
  // fire at all in a backgrounded or hidden view), and calling sync() straight
  // from the effect body would be a synchronous setState in an effect. A
  // zero-delay timer fires everywhere, and layout is already resolved by then.
  // Re-runs on item count because adding cards grows scrollWidth without
  // resizing the container the observer is watching.
  useEffect(() => {
    const el = rowRef.current;
    if (!el) return;
    const t = setTimeout(sync, 0);
    const ro = new ResizeObserver(sync);
    ro.observe(el);
    return () => {
      clearTimeout(t);
      ro.disconnect();
    };
  }, [sync, items.length]);

  // Advance by whole cards so the snap points still line up. Card width and gap
  // are measured rather than hard-coded, so this keeps working if the card is
  // ever resized.
  const go = (direction: -1 | 1) => {
    const el = rowRef.current;
    if (!el) return;
    const card = el.firstElementChild as HTMLElement | null;
    const gap = parseFloat(getComputedStyle(el).columnGap) || 0;
    const stride = card ? card.getBoundingClientRect().width + gap : 0;
    const step = stride
      ? Math.max(1, Math.floor(el.clientWidth / stride)) * stride
      : el.clientWidth;
    // Smoothness is asked for here rather than via a `scroll-smooth` class, so
    // it applies to the arrows only and never to the row's own scroll position
    // being set programmatically elsewhere.
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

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
        The wrapper is content-width and only exists to anchor the arrows; the
        full-bleed negative margins stay on the scroller itself, which is the
        idiom ListingPageLayout documents for this slot. overscroll-x-contain is
        what stops a flick at either end of the row from scrolling the page.
      */}
      <div className="relative">
        <div
          ref={rowRef}
          onScroll={sync}
          className="flex gap-4 overflow-x-auto overscroll-x-contain pb-2 snap-x -mx-4 px-4 md:mx-0 md:px-0"
        >
          {items.map((item) => (
            <SimilarItemCard key={item.id} item={item} />
          ))}
        </div>

        {/* Hidden outright when everything already fits — a pair of permanently
            dead arrows reads as broken. They sit at the vertical middle, clear
            of each card's wishlist heart in the top-right corner. */}
        {(canLeft || canRight) && (
          <>
            <button
              type="button"
              onClick={() => go(-1)}
              disabled={!canLeft}
              aria-label="Scroll similar items left"
              className={`${ARROW} left-1 md:-left-4`}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => go(1)}
              disabled={!canRight}
              aria-label="Scroll similar items right"
              className={`${ARROW} right-1 md:-right-4`}
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}
      </div>
    </section>
  );
}
