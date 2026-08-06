'use client';

import { Heart } from 'lucide-react';
import type { Favourite } from './useFavourite';

// Presentational heart toggle floated over an image. State and persistence live
// in useFavourite, so this and the listing's wishlist action can be driven by
// one hook and stay in sync.
export default function FavouriteButton({
  favourited,
  busy,
  toggle,
}: Favourite) {
  const onClick = (e: React.MouseEvent) => {
    // Cards wrap this button in a Link — don't navigate when toggling.
    e.preventDefault();
    e.stopPropagation();
    toggle();
  };

  // The white disc keeps the heart legible over both light and dark
  // photography; opacity marks the pending state without resizing anything.
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={busy}
      aria-pressed={favourited}
      aria-label={favourited ? 'Remove from saved' : 'Save to wishlist'}
      className="absolute top-2 right-2 z-10 w-8 h-8 rounded-full bg-white/90 backdrop-blur flex items-center justify-center shadow-sm hover:bg-white transition-colors disabled:opacity-60"
    >
      <Heart
        size={16}
        className={favourited ? 'fill-primary text-primary' : 'text-neutral-4'}
      />
    </button>
  );
}
