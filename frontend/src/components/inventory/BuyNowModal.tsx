'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  X,
  CheckCircle,
  MessagesSquare,
  PackageX,
  TriangleAlert,
} from 'lucide-react';
import api from '@/lib/api';
import { apiErrorData, apiErrorMessage } from '@/lib/offers';
import { fmtGbp } from '@/lib/inventory';

interface Agreed {
  dealId: string;
  conversationId: string | null;
}

// Agreeing the asking price outright. Two of the outcomes here are not errors
// even though they arrive as failed requests — losing the race for an item, and
// the owner having changed the price mid-flow — so each gets its own plain
// panel rather than a red box. They are matched on the backend's `code`, never
// on the message copy.
export default function BuyNowModal({
  open,
  onClose,
  onStale,
  itemId,
  brand,
  model,
  askingPrice,
}: {
  open: boolean;
  onClose: () => void;
  /** The item's state on the server moved on — the page should refetch. */
  onStale: () => void;
  itemId: string;
  brand: string;
  model: string;
  askingPrice: number;
}) {
  const router = useRouter();
  const [submitting, setSubmitting] = useState(false);
  const [agreed, setAgreed] = useState<Agreed | null>(null);
  const [gone, setGone] = useState(false);
  const [newPrice, setNewPrice] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  // The price actually sent. Every outcome panel quotes this rather than the
  // prop, which the page refetches out from under us on a stale outcome.
  const [attempted, setAttempted] = useState(askingPrice);

  if (!open) return null;

  // Reopening must start clean — otherwise re-confirming after a price change
  // just shows the stale "the price changed" panel again.
  const close = () => {
    setAgreed(null);
    setGone(false);
    setNewPrice(null);
    setError(null);
    onClose();
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    setAttempted(askingPrice);
    try {
      const { data } = await api.post<Agreed>(
        `/dealer/inventory/${itemId}/buy`,
        { expectedPrice: askingPrice },
      );
      setAgreed(data);
      // Success moves the item on just as much as losing the race does: it is
      // now reserved to this buyer. Without this the page behind the panel
      // keeps its `available` copy, so closing it leaves the listing offering
      // a purchase the dealer has already made. The mount condition below the
      // page's modal is looser than the buy button's precisely so this
      // refetch cannot unmount the panel mid-read.
      onStale();
    } catch (e) {
      const body = apiErrorData(e);
      if (body?.code === 'ITEM_UNAVAILABLE') {
        setGone(true);
        onStale();
      } else if (body?.code === 'PRICE_CHANGED') {
        setNewPrice(
          typeof body.askingPrice === 'number' ? body.askingPrice : null,
        );
        onStale();
      } else {
        setError(
          apiErrorMessage(e, 'Unable to complete this purchase. Please try again.'),
        );
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-7">
          <h2 className="text-base font-bold text-black">
            {agreed ? 'Deal agreed' : 'Buy at asking price'}
          </h2>
          <button
            disabled={submitting}
            onClick={close}
            className="p-1.5 rounded-lg hover:bg-neutral-8 transition-colors"
          >
            <X size={18} className="text-neutral-4" />
          </button>
        </div>

        {agreed ? (
          <div className="p-6 text-center">
            <div className="w-14 h-14 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-4">
              <CheckCircle size={28} className="text-primary" />
            </div>
            <h3 className="text-lg font-bold text-black mb-1">
              Agreed at {fmtGbp(attempted)}
            </h3>
            <p className="text-sm text-neutral-4 mb-5">
              The dealer has been notified and a conversation is open. Complete
              directly between yourselves, off-platform.
            </p>
            <div className="flex gap-2">
              {agreed.conversationId && (
                <button
                  onClick={() =>
                    router.push(`/dealer/messages?conv=${agreed.conversationId}`)
                  }
                  className="flex-1 border border-neutral-7 text-neutral-3 text-sm font-semibold py-2.5 rounded-lg hover:bg-neutral-8 transition-colors"
                >
                  Message dealer
                </button>
              )}
              <button
                onClick={() => router.push(`/dealer/deals/${agreed.dealId}`)}
                className="flex-1 bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
              >
                View deal
              </button>
            </div>
          </div>
        ) : gone ? (
          <div className="p-6 text-center">
            <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
              <PackageX className="w-7 h-7 text-neutral-5" />
            </div>
            <h3 className="text-lg font-bold text-black mb-1">
              This item is no longer available
            </h3>
            <p className="text-sm text-neutral-4 mb-5">
              Another dealer agreed it first. Nothing has been charged or
              committed on your side.
            </p>
            <div className="flex gap-2">
              <button
                onClick={close}
                className="flex-1 border border-neutral-7 text-neutral-3 text-sm font-semibold py-2.5 rounded-lg hover:bg-neutral-8 transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => router.push('/dealer/inventory/browse')}
                className="flex-1 bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
              >
                Browse inventory
              </button>
            </div>
          </div>
        ) : newPrice !== null ? (
          <div className="p-6 text-center">
            <div className="w-14 h-14 rounded-full bg-warning/10 flex items-center justify-center mx-auto mb-4">
              <TriangleAlert className="w-7 h-7 text-warning" />
            </div>
            <h3 className="text-lg font-bold text-black mb-1">
              The asking price changed
            </h3>
            <p className="text-sm text-neutral-4 mb-5">
              The dealer now asks {fmtGbp(newPrice)}, not {fmtGbp(attempted)}.
              Nothing has been agreed — reopen to confirm the new price.
            </p>
            <button
              onClick={close}
              className="w-full bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
            >
              Close
            </button>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <p className="text-sm text-neutral-4">
              Agreeing the asking price on{' '}
              <span className="font-semibold text-black">
                {brand} {model}
              </span>
              .
            </p>

            <div className="flex items-baseline justify-between border border-neutral-7 rounded-lg px-4 py-3">
              <span className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">
                You agree to pay
              </span>
              <span className="text-xl font-bold text-black">
                {fmtGbp(askingPrice)}
              </span>
            </div>

            <div className="flex items-start gap-2 bg-neutral-9 rounded-lg px-3 py-2.5">
              <MessagesSquare
                size={14}
                className="text-neutral-5 mt-0.5 shrink-0"
              />
              <p className="text-[11px] text-neutral-5">
                This reserves the item and opens a conversation with the dealer.
                No payment is taken here — completion happens directly between
                the two dealers, off-platform.
              </p>
            </div>

            {error && (
              <div className="bg-error/10 border border-error/20 rounded-lg p-3">
                <p className="text-sm text-error">{error}</p>
              </div>
            )}

            <div className="flex gap-2">
              <button
                disabled={submitting}
                onClick={close}
                className="flex-1 border border-neutral-7 text-neutral-3 text-sm font-semibold py-3 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-40"
              >
                Cancel
              </button>
              <button
                disabled={submitting}
                onClick={submit}
                className="flex-1 bg-primary text-white text-sm font-semibold py-3 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-40"
              >
                {submitting ? 'Agreeing...' : 'Confirm purchase'}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
