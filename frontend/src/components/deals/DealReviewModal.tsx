'use client';

import { useState } from 'react';
import Link from 'next/link';
import { X, Star, CheckCircle } from 'lucide-react';
import api from '@/lib/api';
import {
  REVIEW_OUTCOME_META,
  apiErrorMessage,
  type ReviewOutcome,
} from '@/lib/offers';

// One review per party per deal: star rating, comment, and exactly one of the
// three deal outcomes. The backend enforces eligibility and the single-review
// rule; this only collects and submits.
export default function DealReviewModal({
  open,
  onClose,
  onSubmitted,
  dealId,
  subjectId,
  subjectName,
}: {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
  dealId: string;
  subjectId?: string;
  subjectName?: string;
}) {
  const [rating, setRating] = useState(0);
  const [hover, setHover] = useState(0);
  const [comment, setComment] = useState('');
  const [outcome, setOutcome] = useState<ReviewOutcome | ''>('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const canSubmit = rating >= 1 && comment.trim().length >= 1 && !!outcome;

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await api.post(`/dealer/deals/${dealId}/review`, {
        rating,
        comment: comment.trim(),
        outcome,
      });
      setSubmitted(true);
      onSubmitted();
    } catch (e) {
      setError(apiErrorMessage(e, 'Unable to submit review. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[95vh] sm:max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-7 shrink-0">
          <h2 className="text-base font-bold text-black">
            {subjectName ? (
              <>
                Review{' '}
                <Link
                  href={`/dealer/directory/${subjectId}`}
                  className="text-primary hover:underline"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {subjectName}
                </Link>
              </>
            ) : (
              'Leave a review'
            )}
          </h2>
          <button
            disabled={submitting}
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-8 transition-colors"
          >
            <X size={18} className="text-neutral-4" />
          </button>
        </div>

        {submitted ? (
          <div className="p-6 text-center">
            <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={28} className="text-primary" />
            </div>
            <h3 className="text-lg font-bold text-black mb-1">Review submitted</h3>
            <p className="text-sm text-neutral-4 mb-5">
              Thanks — your review has been recorded.
            </p>
            <button
              onClick={onClose}
              className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                  Rating
                </label>
                <div className="flex items-center gap-1">
                  {[1, 2, 3, 4, 5].map((n) => {
                    const active = n <= (hover || rating);
                    return (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setRating(n)}
                        onMouseEnter={() => setHover(n)}
                        onMouseLeave={() => setHover(0)}
                        className="p-0.5"
                        aria-label={`${n} star${n > 1 ? 's' : ''}`}
                      >
                        <Star
                          size={28}
                          className={
                            active
                              ? 'text-warning fill-warning'
                              : 'text-neutral-6'
                          }
                        />
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                  Your review
                </label>
                <textarea
                  value={comment}
                  onChange={(e) => setComment(e.target.value)}
                  rows={4}
                  maxLength={2000}
                  placeholder="How did the deal go?"
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary resize-none"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-2">
                  Deal outcome
                </label>
                <div className="space-y-2">
                  {REVIEW_OUTCOME_META.map((o) => {
                    const active = outcome === o.value;
                    return (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => setOutcome(o.value)}
                        className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors ${
                          active
                            ? 'border-primary bg-primary/5'
                            : 'border-neutral-7 hover:border-neutral-5'
                        }`}
                      >
                        <p className="text-sm font-semibold text-black">
                          {o.label}
                        </p>
                        <p className="text-xs text-neutral-5 mt-0.5">
                          {o.description}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              {error && (
                <div className="bg-error/10 border border-error/20 rounded-lg p-3">
                  <p className="text-sm text-error">{error}</p>
                </div>
              )}
            </div>

            <div className="px-5 py-4 border-t border-neutral-7 shrink-0">
              <button
                disabled={submitting || !canSubmit}
                onClick={submit}
                className="w-full bg-primary text-white text-sm font-semibold py-3 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-40"
              >
                {submitting ? 'Submitting...' : 'Submit review'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
