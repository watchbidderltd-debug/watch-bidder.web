'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';

/**
 * Owns the wishlist toggle for one inventory item.
 *
 * Lives in a hook rather than in FavouriteButton so a surface can render more
 * than one control for the same item — the listing detail page shows a heart
 * over the gallery and a labelled Save button in the action group, and both
 * must read the same state, share one in-flight guard and report one error.
 *
 * Optimistic: flips immediately, reverts and reports if the request fails.
 */

export interface Favourite {
  favourited: boolean;
  busy: boolean;
  /** Empty when the last toggle succeeded. */
  error: string;
  toggle: () => void;
}

export default function useFavourite(
  itemId: string,
  initialFavourited: boolean,
  onChange?: (favourited: boolean) => void,
): Favourite {
  const [favourited, setFavourited] = useState(initialFavourited);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Detail pages fetch the item after mount, so the real value arrives on a
  // later render than the first. Re-seed when it does. This only fires when
  // the caller's value actually changes — once, on load — so it cannot stomp
  // on an optimistic flip.
  useEffect(() => {
    setFavourited(initialFavourited);
  }, [initialFavourited]);

  const toggle = async () => {
    if (busy) return;

    const next = !favourited;
    setFavourited(next);
    setBusy(true);
    setError('');
    onChange?.(next);
    try {
      if (next) {
        await api.post(`/dealer/inventory/${itemId}/favourite`);
      } else {
        await api.delete(`/dealer/inventory/${itemId}/favourite`);
      }
    } catch {
      setFavourited(!next);
      setError(
        next
          ? 'Could not save to your wishlist. Please try again.'
          : 'Could not remove from your wishlist. Please try again.',
      );
      onChange?.(!next);
    } finally {
      setBusy(false);
    }
  };

  return { favourited, busy, error, toggle };
}
