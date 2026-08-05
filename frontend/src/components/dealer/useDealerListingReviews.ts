'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { DealerPublicProfileData } from '@/lib/directory';

/**
 * Shape returned by GET /dealers/:id/reviews — the rating summary plus the
 * newest handful of reviews, for the section at the foot of a listing.
 *
 * Picked from DealerPublicProfileData rather than declared fresh, for the same
 * reason DealerReputationData is: the listing section and the profile render the
 * same reviews, so the two must not be able to describe them differently.
 *
 * Declared here rather than beside DealerReputationData in lib/directory.ts only
 * to keep this change off a file another ticket is mid-flight in. It belongs
 * there and can be hoisted at zero cost.
 */
export type DealerListingReviewsData = Pick<
  DealerPublicProfileData,
  'reliability' | 'starRating' | 'reviews'
>;

/**
 * The single reader of GET /dealers/:id/reviews.
 *
 * Third sibling of useDealerProfile (the whole card, on demand) and
 * useDealerReputation (three numbers, on mount).
 *
 * Returns `{ data, loading }` rather than `X | null`, because the section needs
 * to tell four states apart and `useDealerReputation`'s shape can only tell
 * three:
 *   loading                    → nothing yet
 *   !loading && data === null  → the call failed; render nothing. No banner and
 *                                no zeros — a red box under someone's watch
 *                                because a nice-to-have 500'd is the worse
 *                                outcome, and a dealer suspended since the page
 *                                rendered legitimately 404s here
 *   !loading && no reviews     → the dealer genuinely has none, which is a fact
 *                                about the counterparty and gets its own empty
 *                                state — not the same thing as a failure
 *   !loading && reviews        → render them
 *
 * `loadedFor` lags `dealerId` until that dealer's fetch settles, the same trick
 * useSimilarItems uses, so the effect never calls setState synchronously.
 */
export default function useDealerListingReviews(dealerId: string) {
  const [data, setData] = useState<DealerListingReviewsData | null>(null);
  const [loadedFor, setLoadedFor] = useState<string | null>(null);
  const loading = loadedFor !== dealerId;

  useEffect(() => {
    let active = true;

    api
      .get<DealerListingReviewsData>(`/dealers/${dealerId}/reviews`)
      .then(({ data: loaded }) => {
        if (active) setData(loaded);
      })
      .catch(() => {
        if (active) setData(null);
      })
      .finally(() => {
        if (active) setLoadedFor(dealerId);
      });

    return () => {
      active = false;
    };
  }, [dealerId]);

  return { data, loading };
}
