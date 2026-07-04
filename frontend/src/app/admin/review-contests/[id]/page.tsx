'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import {
  ArrowLeft,
  ShieldCheck,
  ShieldX,
  Star,
  CornerDownRight,
} from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';
import { fmtGbp } from '@/lib/inventory';
import { apiErrorMessage } from '@/lib/offers';

interface InternalNote {
  text: string;
  adminName: string;
  createdAt: string;
}

interface Contest {
  id: string;
  status: 'open' | 'resolved';
  outcome: 'upheld' | 'removed' | null;
  reason: string;
  createdAt: string;
  claimedBy: string | null;
  claimedByName: string | null;
  claimedByMe: boolean;
  internalNotes: InternalNote[];
  resolvedAt: string | null;
  resolutionNote: string | null;
  resolvedBy: string | null;
  reviewId: string;
  rating: number;
  comment: string;
  reviewOutcome: 'completed' | 'no_fault' | 'backed_out';
  reviewCreatedAt: string;
  reply: string | null;
  dealId: string;
  brand: string;
  model: string;
  reference: string;
  agreedPrice: number;
  dealStatus: string;
  reviewerId: string;
  reviewerName: string;
  subjectId: string;
  subjectName: string;
}

const REVIEW_OUTCOME_META: Record<string, { label: string; badge: string }> = {
  completed: { label: 'Completed', badge: 'bg-success/10 text-success' },
  no_fault: { label: 'Not completed', badge: 'bg-neutral-8 text-neutral-4' },
  backed_out: { label: 'Backed out', badge: 'bg-error/10 text-error' },
};

function fmtTime(str: string) {
  return new Date(str).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminReviewContestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [c, setC] = useState<Contest | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [resolveNote, setResolveNote] = useState('');

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<Contest>(`/admin/review-contests/${id}`);
      setC(data);
    } catch {
      setError('Contest not found.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const run = async (fn: () => Promise<unknown>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
      await load();
    } catch (e) {
      setError(apiErrorMessage(e, 'Action failed. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  const resolve = (outcome: 'upheld' | 'removed') =>
    run(() =>
      api.post(`/admin/review-contests/${id}/resolve`, {
        outcome,
        note: resolveNote.trim() || undefined,
      }),
    );

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!c) {
    return (
      <div className="text-center py-20">
        <p className="text-base font-semibold text-black mb-3">
          {error || 'Contest not found'}
        </p>
        <button
          onClick={() => router.push('/admin/review-contests')}
          className="text-sm font-semibold text-primary hover:text-primary/80"
        >
          Back to review contests
        </button>
      </div>
    );
  }

  const outcomeMeta = REVIEW_OUTCOME_META[c.reviewOutcome];

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <button
        onClick={() => router.push('/admin/review-contests')}
        className="flex items-center gap-1.5 text-sm font-semibold text-neutral-4 hover:text-black transition-colors"
      >
        <ArrowLeft size={16} /> Review contests
      </button>

      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-black">
            Contested review — {c.brand} {c.model}
          </h1>
          <p className="text-sm text-neutral-4 mt-0.5">
            {c.reviewerName} reviewed {c.subjectName}; {c.subjectName} reported
            it as unfair.
          </p>
        </div>
        <StatusBadge status={c.status} />
      </div>

      {error && (
        <div className="bg-error/10 border border-error/20 rounded-lg p-3">
          <p className="text-sm text-error">{error}</p>
        </div>
      )}

      <div className="grid md:grid-cols-2 gap-6">
        {/* Left: the review under appeal + its context */}
        <div className="space-y-6">
          <section className="bg-white border border-neutral-8 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-black uppercase tracking-wide">
              Deal
            </h2>
            <Row label="Item" value={`${c.brand} ${c.model}`} />
            <Row label="Agreed price" value={fmtGbp(c.agreedPrice)} />
            <Row label="Deal status" value={c.dealStatus} />
            <Row label="Reviewer" value={c.reviewerName} />
            <Row label="Reviewed dealer" value={c.subjectName} />
          </section>

          <section className="bg-white border border-neutral-8 rounded-xl p-5 space-y-3">
            <h2 className="text-sm font-bold text-black uppercase tracking-wide">
              The review
            </h2>
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-0.5">
                {[1, 2, 3, 4, 5].map((i) => (
                  <Star
                    key={i}
                    size={14}
                    className={
                      c.rating >= i
                        ? 'text-warning fill-warning'
                        : 'text-neutral-7'
                    }
                  />
                ))}
              </span>
              {outcomeMeta && (
                <span
                  className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${outcomeMeta.badge}`}
                >
                  {outcomeMeta.label}
                </span>
              )}
              <span className="text-xs text-neutral-5">
                {fmtTime(c.reviewCreatedAt)}
              </span>
            </div>
            <p className="text-sm text-neutral-3 whitespace-pre-wrap">
              {c.comment}
            </p>
            {c.reply && (
              <div className="ml-4 pl-3 border-l-2 border-neutral-8">
                <p className="text-xs font-semibold text-neutral-4 flex items-center gap-1">
                  <CornerDownRight className="w-3 h-3" /> Response from{' '}
                  {c.subjectName}
                </p>
                <p className="text-sm text-neutral-3 mt-1">{c.reply}</p>
              </div>
            )}
          </section>

          <section className="bg-white border border-neutral-8 rounded-xl p-5 space-y-2">
            <h2 className="text-sm font-bold text-black uppercase tracking-wide">
              Why it was reported
            </h2>
            <p className="text-xs text-neutral-5">
              Filed by {c.subjectName} · {fmtTime(c.createdAt)}
            </p>
            <p className="text-sm text-neutral-3 whitespace-pre-wrap">
              {c.reason}
            </p>
          </section>
        </div>

        {/* Right: the ruling */}
        <section className="bg-white border border-neutral-8 rounded-xl p-5 space-y-4 self-start">
          <h2 className="text-sm font-bold text-black uppercase tracking-wide">
            Ruling
          </h2>
          <p className="text-xs text-neutral-4">
            {c.claimedBy
              ? `Claimed by ${c.claimedByName ?? 'admin'}`
              : 'Unclaimed'}
          </p>

          {c.status === 'resolved' ? (
            <div
              className={`rounded-lg p-3 border ${
                c.outcome === 'removed'
                  ? 'bg-error/10 border-error/20'
                  : 'bg-success/10 border-success/20'
              }`}
            >
              <p
                className={`text-sm font-semibold ${
                  c.outcome === 'removed' ? 'text-error' : 'text-success'
                }`}
              >
                {c.outcome === 'removed' ? 'Review removed' : 'Review upheld'}{' '}
                by {c.resolvedBy}
              </p>
              {c.resolutionNote && (
                <p className="text-xs text-neutral-4 mt-1">
                  {c.resolutionNote}
                </p>
              )}
            </div>
          ) : (
            <>
              {!c.claimedByMe && (
                <button
                  disabled={busy}
                  onClick={() =>
                    run(() =>
                      api.post(`/admin/review-contests/${id}/claim`, {
                        force: !!c.claimedBy,
                      }),
                    )
                  }
                  className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-7 text-sm font-semibold text-neutral-3 hover:bg-neutral-8 disabled:opacity-40"
                >
                  {c.claimedBy ? 'Take over claim' : 'Claim contest'}
                </button>
              )}

              {c.claimedByMe && (
                <>
                  <div>
                    <label className="text-[11px] text-neutral-5 uppercase tracking-wide block mb-1.5">
                      Resolution note (optional)
                    </label>
                    <textarea
                      value={resolveNote}
                      onChange={(e) => setResolveNote(e.target.value)}
                      rows={2}
                      placeholder="Reasoning shared with neither party — internal record..."
                      className="w-full border border-neutral-7 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary resize-none"
                    />
                  </div>
                  <button
                    disabled={busy}
                    onClick={() => resolve('upheld')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 disabled:opacity-40"
                  >
                    <ShieldCheck size={15} /> Uphold — review stays
                  </button>
                  <button
                    disabled={busy}
                    onClick={() => resolve('removed')}
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-lg border border-error/30 text-error text-sm font-semibold hover:bg-error/5 disabled:opacity-40"
                  >
                    <ShieldX size={15} /> Remove — stops counting
                  </button>
                  <p className="text-[11px] text-neutral-5">
                    Removing hides the review from the profile and reverses its
                    effect on the reliability score and star rating. Both
                    dealers are notified either way.
                  </p>
                </>
              )}
            </>
          )}

          {/* Internal notes */}
          <div className="pt-3 border-t border-neutral-8 space-y-2">
            <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
              Internal notes
            </p>
            {c.internalNotes.length === 0 && (
              <p className="text-xs text-neutral-5">No notes yet.</p>
            )}
            {c.internalNotes.map((n, i) => (
              <div key={i} className="bg-neutral-9 rounded-lg p-2.5">
                <p className="text-sm text-neutral-3">{n.text}</p>
                <p className="text-[11px] text-neutral-5 mt-1">
                  {n.adminName} · {fmtTime(n.createdAt)}
                </p>
              </div>
            ))}
            <div className="flex gap-2">
              <input
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Add internal note..."
                className="flex-1 border border-neutral-7 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-primary"
              />
              <button
                disabled={busy || !note.trim()}
                onClick={() =>
                  run(async () => {
                    await api.post(`/admin/review-contests/${id}/notes`, {
                      text: note.trim(),
                    });
                    setNote('');
                  })
                }
                className="px-3 py-2 rounded-lg bg-neutral-8 text-sm font-semibold text-neutral-3 hover:bg-neutral-7 disabled:opacity-40"
              >
                Add
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
        {label}
      </p>
      <p className="text-sm font-semibold text-black text-right">{value}</p>
    </div>
  );
}
