'use client';

import { useState } from 'react';
import { Upload } from 'lucide-react';
import type { Transaction } from '../types';
import api from '@/lib/api';

export function RevisedPriceModal({
  tx,
  endpoint,
  onClose,
  onSubmitted,
}: {
  tx: Transaction;
  endpoint: string;
  onClose: () => void;
  onSubmitted: () => Promise<unknown>;
}) {
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [photos, setPhotos] = useState<File[]>([]);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    const parsed = parseInt(amount);
    if (!parsed || parsed <= 0) {
      setError('Enter a valid amount');
      return;
    }
    if (!reason.trim()) {
      setError('Reason is required');
      return;
    }
    setSaving(true);
    setError('');
    try {
      const form = new FormData();
      form.append('amount', String(parsed));
      form.append('reason', reason.trim());
      for (const f of photos) form.append('photos', f);
      await api.post(`${endpoint}/${tx.id}/revised-price`, form);
      await onSubmitted();
      onClose();
    } catch {
      setError('Failed to send proposal. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 px-4">
      <div className="bg-white rounded-2xl p-6 w-full max-w-md shadow-xl">
        <h2 className="text-lg font-semibold text-black mb-1">
          Propose a Revised Price
        </h2>
        <p className="text-sm text-neutral-4 mb-5">
          If your inspection reveals condition or authenticity details that
          affect the value, you can propose a revised price. The seller will be
          notified.
        </p>
        <div className="space-y-4 mb-5">
          <div>
            <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">
              Revised Price (£)
            </label>
            <input
              type="number"
              min="1"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              placeholder={`Original: £${tx.amount.toLocaleString()}`}
              className="mt-1 w-full border border-neutral-7 rounded-lg px-3 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:border-primary"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">
              Reason (required)
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={3}
              placeholder="Describe what you found during inspection..."
              className="mt-1 w-full border border-neutral-7 rounded-lg px-3 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:border-primary resize-none"
            />
          </div>
          <div>
            <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide">
              Photos (optional but recommended)
            </label>
            <label className="mt-1 flex items-center gap-2 border border-dashed border-neutral-6 rounded-lg px-3 py-2.5 cursor-pointer hover:border-primary transition-colors">
              <Upload size={14} className="text-neutral-5" />
              <span className="text-sm text-neutral-4">
                {photos.length > 0
                  ? `${photos.length} photo${photos.length > 1 ? 's' : ''} selected`
                  : 'Add photos'}
              </span>
              <input
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => setPhotos(Array.from(e.target.files ?? []))}
              />
            </label>
          </div>
        </div>
        {error && <p className="text-xs text-error mb-3">{error}</p>}
        <div className="flex gap-3 justify-end">
          <button
            disabled={saving}
            onClick={onClose}
            className="px-5 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-50"
          >
            Cancel
          </button>
          <button
            disabled={saving}
            onClick={handleSubmit}
            className="flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {saving && (
              <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
            )}
            Send Proposal
          </button>
        </div>
      </div>
    </div>
  );
}
