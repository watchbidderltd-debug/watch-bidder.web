'use client';

import { useEffect, useState } from 'react';
import api from '@/lib/api';
import type { DealerReputationData } from '@/lib/directory';

/**
 * The single reader of GET /dealers/:id/reputation.
 *
 * Sibling of useDealerProfile: that one loads the whole business card and only
 * once the quick-view opens. This one loads just the trust signals — star
 * rating, reliability, Established — and loads them on mount, because the
 * listing page shows them inline beneath the title.
 *
 * Returns null until the call lands, and stays null if it fails. Reputation is
 * additive to a block that already renders the avatar fallback, name and
 * location from props, so the right answer to a failure is to leave the strip
 * out — never an error banner, and never a zero, which would read as a bad
 * score rather than a missing one. A dealer suspended since the listing
 * rendered 404s here, and that is exactly the case this covers.
 */
export default function useDealerReputation(
  dealerId: string,
): DealerReputationData | null {
  const [reputation, setReputation] = useState<DealerReputationData | null>(
    null,
  );

  useEffect(() => {
    let active = true;
    api
      .get<DealerReputationData>(`/dealers/${dealerId}/reputation`)
      .then(({ data }) => {
        if (active) setReputation(data);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [dealerId]);

  return reputation;
}
