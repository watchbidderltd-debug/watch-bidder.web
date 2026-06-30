'use client';

import { useState } from 'react';
import { Heart } from 'lucide-react';
import api from '@/lib/api';

interface FavouriteButtonProps {
  itemId: string;
  initialFavourited: boolean;
  // 'overlay' floats over a card image; 'inline' is a labelled button (detail).
  variant?: 'overlay' | 'inline';
  onChange?: (favourited: boolean) => void;
}

// Heart toggle that saves/removes an inventory item from the viewer's wishlist.
// Optimistic — flips immediately and reverts if the request fails.
export default function FavouriteButton({
  itemId,
  initialFavourited,
  variant = 'overlay',
  onChange,
}: FavouriteButtonProps) {
  const [favourited, setFavourited] = useState(initialFavourited);
  const [busy, setBusy] = useState(false);

  const toggle = async (e: React.MouseEvent) => {
    // Cards wrap this button in a Link — don't navigate when toggling.
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;

    const next = !favourited;
    setFavourited(next);
    setBusy(true);
    onChange?.(next);
    try {
      if (next) {
        await api.post(`/dealer/inventory/${itemId}/favourite`);
      } else {
        await api.delete(`/dealer/inventory/${itemId}/favourite`);
      }
    } catch {
      setFavourited(!next);
      onChange?.(!next);
    } finally {
      setBusy(false);
    }
  };

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={toggle}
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

  return (
    <button
      type="button"
      onClick={toggle}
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
