'use client';

import {
  useCallback,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
} from 'react';
import api from '@/lib/api';
import type { DealerPublicProfileData } from '@/lib/directory';

/**
 * The single reader of GET /dealers/:id/profile.
 *
 * Both the full-page DealerPublicProfile and the compact DealerProfileSheet go
 * through here, so the URL and the error copy exist in one place and the two
 * surfaces cannot drift apart.
 *
 * `enabled` lets an overlay defer the fetch until it opens — a listing page
 * should not pay for the whole card unless the dealer actually taps the block.
 * The listing block does show rating and reliability inline, but it reads the
 * much cheaper GET /dealers/:id/reputation (see useDealerReputation), not this.
 */

export interface DealerProfile {
  profile: DealerPublicProfileData | null;
  loading: boolean;
  /** Empty when the last load succeeded. */
  error: string;
  /** For patching one review in place after a reply/contest, without a refetch. */
  setProfile: Dispatch<SetStateAction<DealerPublicProfileData | null>>;
  /** Refetch. Rejects on failure so callers can report it in their own copy. */
  reload: () => Promise<void>;
}

// The endpoint's own failure modes, not the caller's. 403 is unreachable from
// /dealer/* (any dealer may view any dealer) but belongs to the endpoint; 404 is
// very reachable from a listing whose owner has since been suspended or deleted.
function profileErrorMessage(err: unknown): string {
  const status = (err as { response?: { status?: number } })?.response?.status;
  return status === 403
    ? 'This dealer profile becomes available once you have a transaction with them.'
    : status === 404
      ? 'This dealer profile is not available.'
      : 'Failed to load this profile. Please refresh.';
}

export default function useDealerProfile(
  dealerId: string,
  enabled = true,
): DealerProfile {
  const [profile, setProfile] = useState<DealerPublicProfileData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchProfile = useCallback(
    () =>
      api
        .get<DealerPublicProfileData>(`/dealers/${dealerId}/profile`)
        .then((r) => r.data),
    [dealerId],
  );

  // No try/catch — the rejection is the caller's to handle, so a failed refetch
  // after a vouch still surfaces as "Could not update your vouch."
  const reload = useCallback(async () => {
    setProfile(await fetchProfile());
  }, [fetchProfile]);

  useEffect(() => {
    // Already have this dealer: reopening an overlay is instant. Only successes
    // are cached, so a network blip retries rather than sticking on the error.
    if (!enabled || profile?.dealerId === dealerId) return;
    let active = true;
    // State only ever moves inside the callbacks — `loading` starts true and
    // `error` clears on success, so nothing is set synchronously in the effect.
    fetchProfile()
      .then((data) => {
        if (!active) return;
        setProfile(data);
        setError('');
      })
      .catch((err) => {
        if (active) setError(profileErrorMessage(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [enabled, dealerId, profile?.dealerId, fetchProfile]);

  return { profile, loading, error, setProfile, reload };
}
