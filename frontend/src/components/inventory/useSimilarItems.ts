'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { InventoryItemWithDealer } from '@/lib/inventory';

/**
 * Loads the comparable stock shown beneath one listing.
 *
 * Deliberately has no error state. The row is a discovery aid, not part of the
 * listing — when the request fails the section simply does not appear, which is
 * the same thing that happens when there are too few matches. A red box under
 * someone's watch because a nice-to-have call 500'd would be the worse outcome.
 *
 * The minimum-results rule lives on the backend, which returns an empty array
 * rather than a sparse row, so there is no threshold to mirror here.
 *
 * `source` picks which listing the comparables are drawn *for*, not what they
 * are drawn *from*: both endpoints return available dealer inventory, because
 * that is the only stock a dealer can act on immediately and the only stock
 * whose owner may safely be named. An auction's comparables are matched on
 * brand and model alone — see AuctionsService.findSimilarInventory.
 */
export type SimilarSource = 'inventory' | 'auction';

export default function useSimilarItems(
  itemId: string,
  source: SimilarSource = 'inventory',
) {
  const [items, setItems] = useState<InventoryItemWithDealer[]>([]);
  // `loadedFor` lags `itemId` until that item's fetch settles — loading is
  // derived from the gap, the same trick the browse page uses, so the effect
  // never calls setState synchronously. It also means a card click showing a
  // new listing spins rather than briefly showing the previous row's items.
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const loading = loadedFor !== itemId;

  useEffect(() => {
    let active = true;
    const base = source === 'auction' ? 'auctions' : 'inventory';

    api
      .get<InventoryItemWithDealer[]>(`/dealer/${base}/${itemId}/similar`)
      .then(({ data }) => {
        if (active) setItems(data);
      })
      .catch(() => {
        if (active) setItems([]);
      })
      .finally(() => {
        if (active) setLoadedFor(itemId);
      });

    return () => {
      active = false;
    };
  }, [itemId, source]);

  return { items, loading };
}
