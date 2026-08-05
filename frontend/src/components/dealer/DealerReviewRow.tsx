'use client';

import { useState } from 'react';
import Link from 'next/link';
import { CornerDownRight, ShieldQuestion } from 'lucide-react';
import api from '@/lib/api';
import { apiErrorMessage } from '@/lib/offers';
import { monthYear, type DealerReviewItem } from '@/lib/directory';
import Avatar from '@/components/ui/Avatar';
import DealerStars from './DealerStars';

const OUTCOME_TAG: Record<
  DealerReviewItem['outcome'],
  { label: string; badge: string } | null
> = {
  completed: { label: 'Completed', badge: 'bg-success/10 text-success' },
  no_fault: { label: 'Not completed', badge: 'bg-neutral-8 text-neutral-4' },
  backed_out: { label: 'Backed out', badge: 'bg-error/10 text-error' },
};

// One review row, shared by the dealer profile and the reviews section at the
// foot of a listing — the same review must not read two different ways
// depending on where you meet it.
//
// `isOwner` (the profile belongs to the viewer) unlocks the right-of-response
// actions: one editable public reply, and a one-time contest that escalates the
// review to admin. Both patch the parent's state on success so the page reflects
// the change without a refetch. The listing section passes neither, deliberately
// — it renders on the reviewed dealer's own listing too, and the place to answer
// a review is the profile, where the whole history is.
export default function DealerReviewRow({
  review: r,
  dealerName,
  reviewerHrefBase,
  isOwner = false,
  onUpdate,
}: {
  review: DealerReviewItem;
  /** Whose profile this is — attributes the public reply beneath the review. */
  dealerName: string;
  /**
   * Route base for the reviewing dealer's own profile. Every reviewer is a
   * dealer — reviews hang off `deals`, which only ever exist between two
   * dealers — so this link always resolves.
   */
  reviewerHrefBase: string;
  /** Unlocks the reply/contest forms. Absent on read-only surfaces. */
  isOwner?: boolean;
  onUpdate?: (id: string, patch: Partial<DealerReviewItem>) => void;
}) {
  const [mode, setMode] = useState<'idle' | 'reply' | 'contest'>('idle');
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const tag = OUTCOME_TAG[r.outcome];

  const openForm = (next: 'reply' | 'contest') => {
    setMode(next);
    setText(next === 'reply' ? (r.reply ?? '') : '');
    setError('');
  };

  const submit = async () => {
    const value = text.trim();
    if (!value) return;
    setBusy(true);
    setError('');
    try {
      if (mode === 'reply') {
        await api.post(`/dealer/reviews/${r.id}/reply`, { reply: value });
        onUpdate?.(r.id, { reply: value, repliedAt: new Date().toISOString() });
      } else {
        await api.post(`/dealer/reviews/${r.id}/contest`, { reason: value });
        onUpdate?.(r.id, { contestStatus: 'open' });
      }
      setMode('idle');
    } catch (e) {
      setError(apiErrorMessage(e, 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  return (
    <li className="py-4 first:pt-0 last:pb-0">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div className="flex items-center gap-2 min-w-0">
          <Avatar
            src={r.reviewerImage}
            name={r.reviewerName}
            className="w-8 h-8 rounded-full bg-primary/10 text-primary"
            textClassName="text-xs font-semibold"
          />
          <Link
            href={`${reviewerHrefBase}/${r.reviewerId}`}
            className="text-sm font-semibold text-black truncate hover:text-primary hover:underline transition-colors"
            title="View this dealer's profile"
          >
            {r.reviewerName}
          </Link>
          {tag && (
            <span
              className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${tag.badge}`}
            >
              {tag.label}
            </span>
          )}
          {r.contestStatus === 'open' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-warning/10 text-warning">
              <ShieldQuestion className="w-3 h-3" /> Under review
            </span>
          )}
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <DealerStars value={r.rating} />
          <span className="text-xs text-neutral-5">
            {monthYear(r.createdAt)}
          </span>
        </div>
      </div>

      {r.comment && <p className="text-sm text-neutral-3 mt-2">{r.comment}</p>}

      {/* the dealer's public response, visible to everyone */}
      {r.reply && mode !== 'reply' && (
        <div className="mt-3 ml-4 pl-3 border-l-2 border-neutral-8">
          <p className="text-xs font-semibold text-neutral-4 flex items-center gap-1">
            <CornerDownRight className="w-3 h-3" /> Response from {dealerName}
          </p>
          <p className="text-sm text-neutral-3 mt-1">{r.reply}</p>
        </div>
      )}

      {/* right of response — only on the dealer's own profile */}
      {isOwner && mode === 'idle' && (
        <div className="flex items-center gap-4 mt-2.5">
          <button
            type="button"
            onClick={() => openForm('reply')}
            className="text-xs font-semibold text-primary hover:underline"
          >
            {r.reply ? 'Edit reply' : 'Reply'}
          </button>
          {r.contestStatus === null && (
            <button
              type="button"
              onClick={() => openForm('contest')}
              className="text-xs font-semibold text-neutral-4 hover:text-error hover:underline"
            >
              Report as unfair
            </button>
          )}
        </div>
      )}

      {isOwner && mode !== 'idle' && (
        <div className="mt-3 space-y-2">
          {mode === 'contest' && (
            <p className="text-xs text-neutral-4">
              Tell us why this review is unfair. Our team will look at it and
              either keep or remove it — you&apos;ll be notified of the outcome.
            </p>
          )}
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value)}
            rows={3}
            maxLength={2000}
            placeholder={
              mode === 'reply'
                ? 'Write a public reply to this review…'
                : 'Explain why this review is unfair…'
            }
            className="w-full text-sm border border-neutral-7 rounded-lg px-3 py-2 focus:outline-none focus:border-primary resize-none"
          />
          {error && <p className="text-xs text-error">{error}</p>}
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={submit}
              disabled={busy || !text.trim()}
              className="px-3 py-1.5 bg-primary text-white text-xs font-semibold rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {busy
                ? 'Sending…'
                : mode === 'reply'
                  ? 'Post reply'
                  : 'Submit report'}
            </button>
            <button
              type="button"
              onClick={() => setMode('idle')}
              disabled={busy}
              className="px-3 py-1.5 text-xs font-semibold text-neutral-4 hover:text-black transition-colors"
            >
              Cancel
            </button>
          </div>
        </div>
      )}
    </li>
  );
}
