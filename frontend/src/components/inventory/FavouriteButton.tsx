'use client';

import { Heart } from 'lucide-react';
import type { Favourite } from './useFavourite';

interface FavouriteButtonProps extends Favourite {
  // 'overlay' floats over an image; 'inline' is a labelled button (detail).
  variant?: 'overlay' | 'inline';
}

// Presentational heart toggle. State and persistence live in useFavourite, so
// two of these can be driven by one hook and stay in sync.
export default function FavouriteButton({
  favourited,
  busy,
  toggle,
  variant = 'overlay',
}: FavouriteButtonProps) {
  const onClick = (e: React.MouseEvent) => {
    // Cards wrap this button in a Link — don't navigate when toggling.
    e.preventDefault();
    e.stopPropagation();
    toggle();
  };

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={onClick}
        disabled={busy}
        aria-pressed={favourited}
        className={`inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border text-sm font-semibold transition-colors disabled:opacity-60 ${
          favourited
            ? 'border-primary/30 bg-primary/5 text-primary'
            : 'border-neutral-7 text-neutral-3 hover:bg-neutral-9'
        }`}
      >
        <Heart size={15} className={favourited ? 'fill-primary' : ''} />
        {favourited ? 'Saved' : 'Save'}
      </button>
    );
  }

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
