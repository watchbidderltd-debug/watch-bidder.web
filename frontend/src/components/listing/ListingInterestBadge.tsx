import { Eye } from 'lucide-react';

/**
 * Soft urgency cue floated over the listing hero: how many other dealers have
 * shown recent interest.
 *
 * This component never decides whether the number is big enough to show. That
 * gate lives in the backend, which sends null instead of a low count, so the
 * figure never reaches the browser at all. Adding a check here would mean the
 * real number *is* in the page — readable in the network tab — which is the one
 * thing the feature must not do.
 *
 * Positioned top-left because the hero's other corners are taken: the wishlist
 * heart owns top-right, the arrows sit at the vertical middle, and the dots sit
 * below. Pointer events are off because the hero is a horizontal scroll-snap
 * track, and a static pill sitting on it would swallow the start of a swipe.
 */
export default function ListingInterestBadge({ count }: { count: number }) {
  return (
    <span
      title={`${count} other dealer${count === 1 ? '' : 's'} viewed or saved this listing recently`}
      className="absolute top-2 left-2 z-10 pointer-events-none select-none inline-flex items-center gap-1 bg-black/75 text-white text-[11px] font-semibold px-2 py-1 rounded-full tabular-nums"
    >
      <Eye className="w-3 h-3" />
      {count} interested
    </span>
  );
}
