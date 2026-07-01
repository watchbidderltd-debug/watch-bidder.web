'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { X, Tag, CheckCircle, MessagesSquare } from 'lucide-react';
import api from '@/lib/api';
import { apiErrorMessage } from '@/lib/offers';
import { fmtGbp } from '@/lib/inventory';

export default function MakeOfferModal({
  open,
  onClose,
  itemId,
  brand,
  model,
  askingPrice,
}: {
  open: boolean;
  onClose: () => void;
  itemId: string;
  brand: string;
  model: string;
  askingPrice: number | null;
}) {
  const router = useRouter();
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const parsed = Number(amount);
  const canSubmit = Number.isInteger(parsed) && parsed > 0;

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await api.post(`/dealer/inventory/${itemId}/offers`, {
        amount: parsed,
        message: message.trim() || undefined,
      });
      setSubmitted(true);
    } catch (e) {
      setError(apiErrorMessage(e, 'Unable to send offer. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-md sm:rounded-2xl rounded-t-2xl shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-7">
          <h2 className="text-base font-bold text-black">Make an offer</h2>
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
            <h3 className="text-lg font-bold text-black mb-1">Offer sent</h3>
            <p className="text-sm text-neutral-4 mb-5">
              The dealer has been notified. You can track it in your offers.
            </p>
            <div className="flex gap-2">
              <button
                onClick={onClose}
                className="flex-1 border border-neutral-7 text-neutral-3 text-sm font-semibold py-2.5 rounded-lg hover:bg-neutral-8 transition-colors"
              >
                Close
              </button>
              <button
                onClick={() => router.push('/dealer/offers?tab=sent')}
                className="flex-1 bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
              >
                View offers
              </button>
            </div>
          </div>
        ) : (
          <div className="p-5 space-y-4">
            <p className="text-sm text-neutral-4">
              Offering on{' '}
              <span className="font-semibold text-black">
                {brand} {model}
              </span>
              {askingPrice != null && (
                <> — asking {fmtGbp(askingPrice)}</>
              )}
            </p>

            <div>
              <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                Your offer (GBP)
              </label>
              <div className="relative">
                <Tag
                  size={15}
                  className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-5"
                />
                <input
                  type="number"
                  min={1}
                  step={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 4500"
                  className="w-full border border-neutral-7 rounded-lg pl-9 pr-3 py-2.5 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary"
                />
              </div>
            </div>

            <div>
              <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                Message{' '}
                <span className="font-normal text-neutral-5">(optional)</span>
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={3}
                placeholder="Add a note for the dealer..."
                className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary resize-none"
              />
            </div>

            <div className="flex items-start gap-2 bg-neutral-9 rounded-lg px-3 py-2.5">
              <MessagesSquare
                size={14}
                className="text-neutral-5 mt-0.5 shrink-0"
              />
              <p className="text-[11px] text-neutral-5">
                If accepted, a conversation opens between you and the dealer.
                Completion happens directly between dealers, off-platform.
              </p>
            </div>

            {error && (
              <div className="bg-error/10 border border-error/20 rounded-lg p-3">
                <p className="text-sm text-error">{error}</p>
              </div>
            )}

            <button
              disabled={submitting || !canSubmit}
              onClick={submit}
              className="w-full bg-primary text-white text-sm font-semibold py-3 rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-40"
            >
              {submitting ? 'Sending...' : 'Send offer'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
