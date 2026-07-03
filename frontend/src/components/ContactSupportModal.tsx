'use client';

import { useState } from 'react';
import { CheckCircle2, LifeBuoy, Loader2, X } from 'lucide-react';
import api from '@/lib/api';

const CATEGORIES = [
  'General question',
  'Technical issue',
  'Payment or billing',
  'Dispute',
  'Account',
  'Other',
];

interface Props {
  onClose: () => void;
}

// Contact Support form, shared by dealer and seller navs. The backend derives
// the requester's identity and role from the session, so nothing about the user
// is collected here. States: idle form → submitting → success | error.
export default function ContactSupportModal({ onClose }: Props) {
  const [category, setCategory] = useState(CATEGORIES[0]);
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tooShort = message.trim().length < 10;

  const handleSubmit = async () => {
    if (tooShort || submitting) return;
    setSubmitting(true);
    setError(null);
    try {
      await api.post('/support', { category, message: message.trim() });
      setSubmitted(true);
    } catch {
      setError('Could not send your request. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/40 px-4 font-montserrat">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl relative">
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-neutral-4 hover:text-black transition-colors"
          aria-label="Close"
        >
          <X className="w-5 h-5" />
        </button>

        {submitted ? (
          <div className="flex flex-col items-center text-center py-4">
            <CheckCircle2 className="w-12 h-12 text-success mb-4" />
            <h2 className="text-lg font-semibold text-black mb-1">
              Request sent
            </h2>
            <p className="text-sm text-neutral-4 mb-6">
              Thanks — our support team has received your message and will get
              back to you by email.
            </p>
            <button
              onClick={onClose}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors"
            >
              Done
            </button>
          </div>
        ) : (
          <>
            <div className="flex items-center gap-2 mb-1">
              <LifeBuoy className="w-5 h-5 text-primary" />
              <h2 className="text-lg font-semibold text-black">
                Contact Support
              </h2>
            </div>
            <p className="text-sm text-neutral-4 mb-5">
              Hit an issue or need to raise a dispute? Send us a message and
              we&apos;ll reply by email.
            </p>

            <div className="mb-4">
              <label className="text-xs text-neutral-4 uppercase tracking-wide font-medium block mb-1.5">
                Topic
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                disabled={submitting}
                className="w-full border border-neutral-7 rounded-lg px-4 py-2.5 bg-white text-sm text-black focus:outline-none focus:border-primary disabled:opacity-50"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="mb-4">
              <label className="text-xs text-neutral-4 uppercase tracking-wide font-medium block mb-1.5">
                How can we help?
              </label>
              <textarea
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                disabled={submitting}
                rows={5}
                maxLength={5000}
                placeholder="Describe your issue or question in detail…"
                className="w-full border border-neutral-7 rounded-lg px-4 py-3 bg-white text-sm text-black resize-none focus:outline-none focus:border-primary disabled:opacity-50"
              />
            </div>

            {error && <p className="text-sm text-error mb-4">{error}</p>}

            <div className="flex gap-3 justify-end">
              <button
                onClick={onClose}
                disabled={submitting}
                className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={handleSubmit}
                disabled={submitting || tooShort}
                className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-success rounded-lg hover:bg-success/90 transition-colors disabled:opacity-50"
              >
                {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                {submitting ? 'Sending…' : 'Send message'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
