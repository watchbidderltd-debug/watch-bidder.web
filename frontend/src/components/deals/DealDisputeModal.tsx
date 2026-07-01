'use client';

import { useState } from 'react';
import { X, Upload, Camera, FileText, CheckCircle } from 'lucide-react';
import api from '@/lib/api';
import { apiErrorMessage } from '@/lib/offers';

const ISSUE_CATEGORIES = [
  "Item doesn't match the agreed description",
  'Other dealer backed out',
  'Payment dispute',
  'Item not received',
  'Other',
];

const OUTCOME_OPTIONS = [
  'Cancel the deal',
  'Mediation / help resolving',
  'Other',
];

export default function DealDisputeModal({
  open,
  onClose,
  onSubmitted,
  dealId,
}: {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => void;
  dealId: string;
}) {
  const [issueCategory, setIssueCategory] = useState('');
  const [description, setDescription] = useState('');
  const [preferredOutcome, setPreferredOutcome] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [files, setFiles] = useState<File[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const canSubmit =
    !!issueCategory && description.trim().length >= 20 && !!preferredOutcome;

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('issueCategory', issueCategory);
      form.append('description', description.trim());
      form.append('preferredOutcome', preferredOutcome);
      if (additionalNotes.trim()) {
        form.append('additionalNotes', additionalNotes.trim());
      }
      for (const f of files) form.append('evidence', f);
      await api.post(`/dealer/deals/${dealId}/dispute`, form);
      setSubmitted(true);
      onSubmitted();
    } catch (e) {
      setError(apiErrorMessage(e, 'Unable to submit dispute. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm p-0 sm:p-4">
      <div className="bg-white w-full sm:max-w-lg sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[95vh] sm:max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-7 shrink-0">
          <h2 className="text-base font-bold text-black">Raise a dispute</h2>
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
            <h3 className="text-lg font-bold text-black mb-1">Dispute filed</h3>
            <p className="text-sm text-neutral-4 mb-5">
              Our team will review the deal and its conversation, and follow up.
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
                  What&apos;s the issue?
                </label>
                <select
                  value={issueCategory}
                  onChange={(e) => setIssueCategory(e.target.value)}
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black bg-white focus:outline-none focus:border-primary"
                >
                  <option value="">Select an issue...</option>
                  {ISSUE_CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                  Describe what happened
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  placeholder="Provide as much detail as possible (min. 20 characters)..."
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary resize-none"
                />
                <p
                  className={`text-[11px] mt-1 ${description.length >= 20 ? 'text-neutral-5' : 'text-error'}`}
                >
                  {description.length}/20 characters minimum
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                  Preferred outcome
                </label>
                <select
                  value={preferredOutcome}
                  onChange={(e) => setPreferredOutcome(e.target.value)}
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black bg-white focus:outline-none focus:border-primary"
                >
                  <option value="">Select an outcome...</option>
                  {OUTCOME_OPTIONS.map((o) => (
                    <option key={o} value={o}>
                      {o}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-2">
                  Evidence{' '}
                  <span className="font-normal text-neutral-5">(optional)</span>
                </label>
                <div className="border-2 border-dashed border-neutral-6 rounded-lg p-5 text-center">
                  <Upload size={24} className="text-neutral-5 mx-auto mb-2" />
                  <label className="inline-flex items-center gap-2 bg-primary/10 text-primary text-sm font-semibold px-4 py-2 rounded-lg hover:bg-primary/15 transition-colors cursor-pointer">
                    <Camera size={16} /> Add evidence
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        const picked = Array.from(e.target.files ?? []);
                        if (picked.length) setFiles((p) => [...p, ...picked]);
                        e.currentTarget.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>
                {files.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {files.map((f, i) => (
                      <div
                        key={`${f.name}-${i}`}
                        className="flex items-center justify-between bg-neutral-9 rounded-lg px-3 py-2"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileText size={14} className="text-primary shrink-0" />
                          <span className="text-sm text-black truncate">
                            {f.name}
                          </span>
                        </div>
                        <button
                          onClick={() =>
                            setFiles((p) => p.filter((_, idx) => idx !== i))
                          }
                          className="p-1 rounded hover:bg-neutral-7 transition-colors"
                        >
                          <X size={14} className="text-neutral-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-1.5">
                  Additional notes{' '}
                  <span className="font-normal text-neutral-5">(optional)</span>
                </label>
                <textarea
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  rows={2}
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary resize-none"
                />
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
                {submitting ? 'Submitting...' : 'Submit dispute'}
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
