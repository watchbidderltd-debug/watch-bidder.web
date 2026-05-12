'use client';

import { useEffect, useState } from 'react';
import { loadStripe } from '@stripe/stripe-js';
import {
  Elements,
  CardNumberElement,
  CardExpiryElement,
  CardCvcElement,
  useStripe,
  useElements,
} from '@stripe/react-stripe-js';
import { CreditCard, Loader2, ShieldCheck } from 'lucide-react';
import api from '@/lib/api';

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY!,
);

interface ExistingCard {
  last4: string;
  brand: string;
}

interface CardFormProps {
  clientSecret: string;
  onSuccess: () => void;
  onCancel: () => void;
}

const stripeElementStyle = {
  base: {
    fontSize: '14px',
    color: '#0a0a0a',
    fontFamily: 'inherit',
    '::placeholder': { color: '#9ca3af' },
  },
  invalid: { color: '#ef4444' },
};

function CardForm({ clientSecret, onSuccess, onCancel }: CardFormProps) {
  const stripe = useStripe();
  const elements = useElements();
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    if (!stripe || !elements) return;
    setSubmitting(true);
    setError(null);

    const cardNumberEl = elements.getElement(CardNumberElement);
    if (!cardNumberEl) {
      setSubmitting(false);
      return;
    }

    const { setupIntent, error: stripeErr } = await stripe.confirmCardSetup(
      clientSecret,
      { payment_method: { card: cardNumberEl } },
    );

    if (stripeErr) {
      setError(stripeErr.message ?? 'Card setup failed.');
      setSubmitting(false);
      return;
    }

    try {
      await api.post('/stripe/save-payment-method', {
        setupIntentId: setupIntent!.id,
      });
      onSuccess();
    } catch {
      setError('Failed to save card. Please try again.');
      setSubmitting(false);
    }
  };

  return (
    <div>
      <div className="space-y-3 mb-4">
        <div>
          <label className="text-xs text-neutral-4 uppercase tracking-wide font-medium block mb-1.5">
            Card number
          </label>
          <div className="border border-neutral-7 rounded-lg px-4 py-3 bg-white">
            <CardNumberElement options={{ style: stripeElementStyle }} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="text-xs text-neutral-4 uppercase tracking-wide font-medium block mb-1.5">
              Expiry date
            </label>
            <div className="border border-neutral-7 rounded-lg px-4 py-3 bg-white">
              <CardExpiryElement options={{ style: stripeElementStyle }} />
            </div>
          </div>
          <div>
            <label className="text-xs text-neutral-4 uppercase tracking-wide font-medium block mb-1.5">
              CVC
            </label>
            <div className="border border-neutral-7 rounded-lg px-4 py-3 bg-white">
              <CardCvcElement options={{ style: stripeElementStyle }} />
            </div>
          </div>
        </div>
      </div>

      {error && (
        <p className="text-sm text-error mb-4">{error}</p>
      )}

      <div className="flex gap-3 justify-end">
        <button
          onClick={onCancel}
          disabled={submitting}
          className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
        >
          Cancel
        </button>
        <button
          onClick={handleSubmit}
          disabled={submitting || !stripe}
          className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
        >
          {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
          {submitting ? 'Saving...' : 'Save Card & Accept Bid'}
        </button>
      </div>
    </div>
  );
}

interface Props {
  onSuccess: () => void;
  onCancel: () => void;
}

export default function StripeSetupModal({ onSuccess, onCancel }: Props) {
  const [loading, setLoading] = useState(true);
  const [clientSecret, setClientSecret] = useState<string | null>(null);
  const [existingCard, setExistingCard] = useState<ExistingCard | null>(null);
  const [replacing, setReplacing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    api
      .post<{ clientSecret: string; existingCard: ExistingCard | null }>(
        '/stripe/setup-intent',
      )
      .then((res) => {
        setClientSecret(res.data.clientSecret);
        setExistingCard(res.data.existingCard);
      })
      .catch(() => setError('Failed to initialise payment setup.'))
      .finally(() => setLoading(false));
  }, []);

  const showCardEntry = !existingCard || replacing;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
        <h2 className="text-lg font-semibold text-black mb-1">
          Add payment method
        </h2>
        <p className="text-sm text-neutral-4 mb-4">
          We won&apos;t charge you now. Your card is on file to cover the
          platform fee (2% of the final price) when the transaction completes.
        </p>

        <div className="flex items-start gap-3 bg-neutral-9 border border-neutral-7 rounded-lg px-4 py-3 mb-5">
          <ShieldCheck className="w-4 h-4 text-neutral-4 shrink-0 mt-0.5" />
          <p className="text-xs text-neutral-4 leading-relaxed">
            Payments are secured by Stripe. Your card details are never stored
            on our servers.
          </p>
        </div>

        {loading && (
          <div className="flex justify-center py-6">
            <Loader2 className="w-6 h-6 animate-spin text-neutral-4" />
          </div>
        )}

        {error && (
          <p className="text-sm text-error mb-4">{error}</p>
        )}

        {!loading && !error && existingCard && !replacing && (
          <div>
            <p className="text-xs text-neutral-4 uppercase tracking-wide font-medium mb-2">
              Card on file
            </p>
            <div className="flex items-center gap-3 border border-neutral-7 rounded-lg px-4 py-3 mb-5">
              <CreditCard className="w-5 h-5 text-neutral-4 shrink-0" />
              <div className="flex-1">
                <p className="text-sm font-semibold text-black capitalize">
                  {existingCard.brand} ****{existingCard.last4}
                </p>
              </div>
            </div>

            <div className="flex gap-3 justify-end">
              <button
                onClick={onCancel}
                className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => setReplacing(true)}
                className="px-4 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors"
              >
                Replace card
              </button>
              <button
                onClick={onSuccess}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors"
              >
                Use this card
              </button>
            </div>
          </div>
        )}

        {!loading && !error && showCardEntry && clientSecret && (
          <Elements stripe={stripePromise} options={{ clientSecret }}>
            <CardForm
              clientSecret={clientSecret}
              onSuccess={onSuccess}
              onCancel={onCancel}
            />
          </Elements>
        )}

        {!loading && !error && showCardEntry && !clientSecret && (
          <div className="flex gap-3 justify-end">
            <button
              onClick={onCancel}
              className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors"
            >
              Cancel
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
