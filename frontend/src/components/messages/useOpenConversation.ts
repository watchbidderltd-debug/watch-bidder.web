'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import api from '@/lib/api';
import { apiErrorMessage } from '@/lib/offers';
import { listingRefParams, type ListingRef } from '@/lib/listing-ref';

/**
 * Opens — or resumes — the conversation with one dealer, and lands the viewer
 * in it.
 *
 * The backend's /messages/conversations/ensure is get-or-create, keyed on a
 * sorted pair of user ids, so calling this twice can never produce a second
 * thread. Reuse is the acceptance criterion; nothing here needs to check.
 *
 * A hook rather than a handler inside a component because two controls now open
 * the same conversation — the action row in the listing's dealer block and the
 * button in the quick-view sheet — and the API call, the busy guard and the
 * error copy have to be identical in both. Same split as useFavourite.
 */

export interface OpenConversation {
  busy: boolean;
  /** Empty when the last attempt succeeded. */
  error: string;
  open: () => void;
}

export default function useOpenConversation(
  otherUserId: string,
  /** Item this conversation is being opened about; carried into the composer. */
  listingRef?: ListingRef,
  /** Runs after the request succeeds, before navigating. The sheet passes its
      onClose so the scroll lock is released and focus restored while this page
      still exists, rather than during the unmount race. */
  onBeforeNavigate?: () => void,
): OpenConversation {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const open = async () => {
    if (busy) return;
    setBusy(true);
    setError('');
    try {
      const { data } = await api.post<{ id: string }>(
        '/messages/conversations/ensure',
        { otherUserId },
      );
      onBeforeNavigate?.();
      // /dealer/messages is fixed, not role-derived: every surface that renders
      // a message action sits under /dealer, which the layout guards by role.
      const ref = listingRef ? `&${listingRefParams(listingRef)}` : '';
      router.push(`/dealer/messages?conv=${data.id}${ref}`);
      // busy stays true on purpose — we are leaving this page, and re-enabling
      // the button mid-navigation just invites a second request.
    } catch (e) {
      setError(
        apiErrorMessage(e, 'Could not open the conversation. Please try again.'),
      );
      setBusy(false);
    }
  };

  return { busy, error, open: () => void open() };
}
