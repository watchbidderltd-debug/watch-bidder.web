'use client';

import { useEffect, useRef, useState } from 'react';
import Image from 'next/image';
import { ChevronLeft, ChevronRight, type LucideIcon } from 'lucide-react';

/**
 * The photo gallery for the three listing detail surfaces:
 *   /dealer/inventory/[id], /dealer/auctions/[id], /seller/listings/[id]
 *
 * Goes in the `gallery` slot of ListingPageLayout. That slot already supplies
 * `min-w-0`, so the scroll track clips instead of widening the page.
 *
 * Swipe is the browser's, not ours: the track is a CSS scroll-snap scroller, so
 * momentum, rubber-band and horizontal-vs-vertical gesture intent all come free
 * and behave natively on touch. Desktop gets arrows instead of drag.
 *
 * The scroll handler is the ONLY writer of `index`; `go()` only commands a
 * scroll and never sets state. One writer plus one commander is why there is no
 * is-this-scroll-programmatic flag here and no feedback loop to break.
 */

export interface ListingGalleryProps {
  /** Photo URLs in upload order. Index 0 is the primary photo. May be empty. */
  photos: string[];
  /** Describes the watch, e.g. "Rolex Submariner". Slide number is appended. */
  alt: string;
  /** Empty-state icon: `Package` on inventory/auction, `Watch` on seller. */
  emptyIcon: LucideIcon;
  /**
   * Controls floated over the hero — currently the wishlist heart (top-right)
   * and the recent-interest badge (top-left). Rendered inside the hero's
   * relative box, so pass something absolutely positioned; pass a fragment for
   * more than one, so each stays a direct child of that box. Keep them in the
   * top corners: the arrows sit at the vertical middle and the dots sit below
   * the hero, and an overlay must never cover either.
   */
  overlay?: React.ReactNode;
}

export default function ListingGallery({
  photos,
  alt,
  emptyIcon: EmptyIcon,
  overlay,
}: ListingGalleryProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);

  const count = photos.length;
  const multiple = count > 1;

  // Keep the active thumbnail centred. Scroll the strip directly rather than
  // scrollIntoView, which also scrolls ancestors — that would yank the page
  // vertically every time the photo changes.
  useEffect(() => {
    const el = stripRef.current;
    const thumb = el?.children[index] as HTMLElement | undefined;
    if (!el || !thumb) return;
    el.scrollTo({
      left: thumb.offsetLeft - (el.clientWidth - thumb.clientWidth) / 2,
      behavior: 'smooth',
    });
  }, [index]);

  if (count === 0) {
    return (
      <div className="relative w-full aspect-[4/3] bg-neutral-8 rounded-xl flex items-center justify-center">
        <EmptyIcon className="w-16 h-16 text-neutral-5" />
        {overlay}
      </div>
    );
  }

  const onScroll = () => {
    const el = trackRef.current;
    // clientWidth is 0 before first paint — guard the divide.
    if (!el || !el.clientWidth) return;
    const i = Math.round(el.scrollLeft / el.clientWidth);
    setIndex((prev) => (i !== prev && i >= 0 && i < count ? i : prev));
  };

  const go = (i: number) => {
    const el = trackRef.current;
    if (!el) return;
    el.scrollTo({ left: i * el.clientWidth });
  };

  const arrow =
    'absolute top-1/2 -translate-y-1/2 w-9 h-9 rounded-full bg-white/90 border border-neutral-8 shadow-sm flex items-center justify-center text-neutral-2 hover:bg-white hover:text-black transition-colors disabled:opacity-40 disabled:cursor-not-allowed';

  return (
    <div
      role={multiple ? 'group' : undefined}
      aria-roledescription={multiple ? 'carousel' : undefined}
      aria-label={multiple ? alt : undefined}
    >
      <div className="relative">
        <div
          ref={trackRef}
          onScroll={onScroll}
          className="flex overflow-x-auto snap-x snap-mandatory scroll-smooth overscroll-x-contain rounded-xl bg-neutral-8 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {photos.map((photo, i) => (
            <div
              key={i}
              className="relative w-full shrink-0 snap-start aspect-[4/3]"
            >
              <Image
                src={photo}
                alt={multiple ? `${alt} — photo ${i + 1} of ${count}` : alt}
                fill
                sizes="(min-width: 1024px) 724px, 100vw"
                loading={i === 0 ? 'eager' : 'lazy'}
                className="object-contain"
              />
            </div>
          ))}
        </div>

        {multiple && (
          <>
            <button
              type="button"
              onClick={() => go(index - 1)}
              disabled={index === 0}
              aria-label="Previous photo"
              className={`${arrow} left-2`}
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              onClick={() => go(index + 1)}
              disabled={index === count - 1}
              aria-label="Next photo"
              className={`${arrow} right-2`}
            >
              <ChevronRight size={18} />
            </button>
          </>
        )}

        {overlay}
      </div>

      {/* flex-wrap is load-bearing, not decoration: each dot is a fixed 24px tap
          target (8px dot + p-2) and padding is not shrinkable, so a single row
          of them is 24 × count wide with no way to compress. At the 20 photos
          the upload endpoint accepts that is 480px, which punches straight out
          of a 382px phone content box and scrolls the whole page sideways. */}
      {multiple && (
        <div className="mt-1 flex flex-wrap items-center justify-center">
          {photos.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => go(i)}
              aria-label={`Go to photo ${i + 1}`}
              aria-current={i === index ? 'true' : undefined}
              // p-2 keeps the tap target at 24px around an 8px dot.
              className="p-2"
            >
              <span
                className={`block w-2 h-2 rounded-full transition-colors ${
                  i === index ? 'bg-primary' : 'bg-neutral-7'
                }`}
              />
            </button>
          ))}
        </div>
      )}

      {/* Thumbnails duplicate the dots exactly, so they are hidden from AT —
          two parallel indicators would double every gallery's tab stops. */}
      {multiple && (
        <div
          ref={stripRef}
          aria-hidden="true"
          className="mt-2 hidden md:flex gap-2 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {photos.map((photo, i) => (
            <button
              key={i}
              type="button"
              tabIndex={-1}
              onClick={() => go(i)}
              className={`relative w-20 shrink-0 aspect-[4/3] rounded-lg overflow-hidden bg-neutral-8 border-2 transition-colors ${
                i === index
                  ? 'border-primary'
                  : 'border-transparent hover:border-neutral-6'
              }`}
            >
              <Image
                src={photo}
                alt=""
                fill
                sizes="80px"
                className="object-cover"
              />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
