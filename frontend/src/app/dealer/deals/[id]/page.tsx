'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  MessagesSquare,
  AlertTriangle,
  CheckCircle,
  XCircle,
  ShieldAlert,
  Star,
} from 'lucide-react';
import api from '@/lib/api';
import { fmtGbp } from '@/lib/inventory';
import {
  DEAL_STATUS_META,
  apiErrorMessage,
  type DealDetail,
} from '@/lib/offers';
import DealDisputeModal from '@/components/deals/DealDisputeModal';
import DealReviewModal from '@/components/deals/DealReviewModal';

export default function DealDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [deal, setDeal] = useState<DealDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [disputeOpen, setDisputeOpen] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      const { data } = await api.get<DealDetail>(`/dealer/deals/${id}`);
      setDeal(data);
    } catch {
      setError('This deal could not be found.');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    void load();
  }, [load]);

  const resolve = async (action: 'complete' | 'cancel') => {
    setBusy(true);
    setError(null);
    try {
      await api.post(`/dealer/deals/${id}/${action}`);
      await load();
    } catch (e) {
      setError(apiErrorMessage(e, 'Something went wrong. Please try again.'));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error && !deal) {
    return (
      <div className="max-w-md mx-auto text-center py-20">
        <p className="text-base font-semibold text-black mb-3">{error}</p>
        <button
          onClick={() => router.push('/dealer/deals')}
          className="text-sm font-semibold text-primary hover:text-primary/80"
        >
          Back to deals
        </button>
      </div>
    );
  }

  if (!deal) return null;

  const meta = DEAL_STATUS_META[deal.status];
  const isOwner = deal.role === 'owner';
  const hasOpenDispute = deal.dispute?.status === 'open';

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <Link
        href="/dealer/deals"
        className="flex items-center gap-1.5 text-sm font-semibold text-neutral-4 hover:text-black transition-colors w-fit"
      >
        <ArrowLeft size={16} /> Deals
      </Link>

      <div className="bg-white border border-neutral-8 rounded-xl p-6">
        <div className="flex items-start justify-between gap-3 mb-4">
          <div>
            <h1 className="text-xl font-bold text-black">
              {deal.brand} {deal.model}
            </h1>
            {deal.reference && (
              <p className="text-sm text-neutral-4 mt-0.5">
                Ref. {deal.reference}
              </p>
            )}
          </div>
          <span
            className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full ${meta.badge}`}
          >
            {meta.label}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-4 mb-5">
          <div>
            <p className="text-[11px] text-neutral-5 uppercase tracking-wide font-medium mb-0.5">
              Agreed price
            </p>
            <p className="text-lg font-bold text-black">
              {fmtGbp(deal.agreedPrice)}
            </p>
          </div>
          <div>
            <p className="text-[11px] text-neutral-5 uppercase tracking-wide font-medium mb-0.5">
              {isOwner ? 'Buyer' : 'Seller'}
            </p>
            <Link
              href={`/dealer/directory/${deal.counterpartyId}`}
              className="text-sm font-semibold text-black hover:text-primary hover:underline transition-colors"
            >
              {deal.counterpartyName}
            </Link>
          </div>
        </div>

        <div className="flex items-start gap-2 bg-neutral-9 rounded-lg px-3 py-2.5 mb-5">
          <ShieldAlert size={15} className="text-neutral-5 mt-0.5 shrink-0" />
          <p className="text-xs text-neutral-5">
            Completion happens directly between the two dealers, off-platform.
            Watch Bidder does not handle payment or shipping for direct deals.
          </p>
        </div>

        {deal.conversationId && (
          <Link
            href={`/dealer/messages?conv=${deal.conversationId}`}
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary/80 mb-5"
          >
            <MessagesSquare size={16} /> Open conversation
          </Link>
        )}

        {error && (
          <div className="bg-error/10 border border-error/20 rounded-lg p-3 mb-4">
            <p className="text-sm text-error">{error}</p>
          </div>
        )}

        {hasOpenDispute && (
          <div className="flex items-start gap-2 bg-warning/10 border border-warning/20 rounded-lg px-3 py-2.5 mb-4">
            <AlertTriangle size={15} className="text-warning mt-0.5 shrink-0" />
            <p className="text-xs text-warning font-medium">
              A dispute is open on this deal. Our team is reviewing it.
            </p>
          </div>
        )}

        {/* Owner actions on an open (accepted) deal */}
        {isOwner && deal.status === 'accepted' && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-neutral-8">
            <button
              disabled={busy}
              onClick={() => resolve('complete')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-40"
            >
              <CheckCircle size={15} /> Mark complete
            </button>
            <button
              disabled={busy}
              onClick={() => resolve('cancel')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg border border-neutral-7 text-neutral-3 text-sm font-semibold hover:bg-neutral-8 transition-colors disabled:opacity-40"
            >
              <XCircle size={15} /> Cancel deal
            </button>
          </div>
        )}

        {/* Review — either party may leave one review of the counterparty */}
        <div className="pt-3 mt-3 border-t border-neutral-8">
          {deal.myReview ? (
            <p className="inline-flex items-center gap-1.5 text-sm font-semibold text-neutral-4">
              <Star size={15} className="text-warning fill-warning" /> You
              reviewed this deal
            </p>
          ) : (
            <button
              onClick={() => setReviewOpen(true)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary/80"
            >
              <Star size={15} /> Leave a review
            </button>
          )}
        </div>

        {/* Either party can raise a dispute unless cancelled or already open */}
        {deal.status !== 'cancelled' && !hasOpenDispute && (
          <div className="pt-3 mt-3 border-t border-neutral-8">
            <button
              onClick={() => setDisputeOpen(true)}
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-error hover:text-error/80"
            >
              <AlertTriangle size={15} /> Raise a dispute
            </button>
          </div>
        )}
      </div>

      <DealDisputeModal
        open={disputeOpen}
        onClose={() => setDisputeOpen(false)}
        onSubmitted={() => void load()}
        dealId={deal.id}
      />

      <DealReviewModal
        open={reviewOpen}
        onClose={() => setReviewOpen(false)}
        onSubmitted={() => void load()}
        dealId={deal.id}
        subjectId={deal.counterpartyId}
        subjectName={deal.counterpartyName}
      />
    </div>
  );
}
