'use client';

import { useState, useEffect } from 'react';
import {
  CheckCircle,
  X,
  FileText,
  Upload,
  Camera,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import type { Role, DisputeOrigin } from '../types';
import {
  DEALER_DISPUTE_ISSUE_CATEGORIES,
  DEALER_DISPUTE_OUTCOME_OPTIONS,
  SELLER_DISPUTE_ISSUE_CATEGORIES,
  SELLER_DISPUTE_OUTCOME_OPTIONS,
  DISPUTE_STEPS,
} from '../constants';
import { generateDisputeRef } from '../utils';
import api from '@/lib/api';

export function DisputeWizardModal({
  open,
  onClose,
  onSubmitted,
  txId,
  role,
  endpoint,
  origin,
}: {
  open: boolean;
  onClose: () => void;
  onSubmitted: () => Promise<unknown>;
  txId: string;
  role: Role;
  endpoint: string;
  origin: DisputeOrigin;
}) {
  const issueCategories =
    role === 'seller'
      ? SELLER_DISPUTE_ISSUE_CATEGORIES
      : DEALER_DISPUTE_ISSUE_CATEGORIES;
  const outcomeOptions =
    role === 'seller'
      ? SELLER_DISPUTE_OUTCOME_OPTIONS
      : DEALER_DISPUTE_OUTCOME_OPTIONS;

  const [step, setStep] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [disputeRef, setDisputeRef] = useState('');
  const [error, setError] = useState<string | null>(null);

  const [issueCategory, setIssueCategory] = useState('');
  const [description, setDescription] = useState('');
  const [preferredOutcome, setPreferredOutcome] = useState('');
  const [additionalNotes, setAdditionalNotes] = useState('');
  const [evidenceFiles, setEvidenceFiles] = useState<File[]>([]);
  const [agreed, setAgreed] = useState(false);

  useEffect(() => {
    if (!open) {
      setStep(0);
      setSubmitting(false);
      setSubmitted(false);
      setDisputeRef('');
      setError(null);
      setIssueCategory('');
      setDescription('');
      setPreferredOutcome('');
      setAdditionalNotes('');
      setEvidenceFiles([]);
      setAgreed(false);
      return;
    }

    if (origin === 'verification' && role === 'dealer') {
      setIssueCategory("Watch doesn't match the listing description");
      setAdditionalNotes('Dispute initiated from the verification step.');
    }
    if (origin === 'revised_price' && role === 'seller') {
      setIssueCategory('Disagreement over revised price');
      setAdditionalNotes(
        "Dispute raised after rejecting the dealer's revised price proposal.",
      );
    }
  }, [open, origin, role]);

  if (!open) return null;

  const canProceedStep0 =
    !!issueCategory.trim() &&
    description.trim().length >= 20 &&
    !!preferredOutcome;
  const canProceedStep1 = true;
  const canSubmit = agreed;

  const removeEvidence = (index: number) => {
    setEvidenceFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const submit = async () => {
    setSubmitting(true);
    setError(null);
    try {
      const form = new FormData();
      form.append('issueCategory', issueCategory.trim());
      form.append('description', description.trim());
      const preferredLabel =
        outcomeOptions.find((o) => o.value === preferredOutcome)
          ?.label ?? preferredOutcome;
      form.append('preferredOutcome', preferredLabel);
      if (additionalNotes.trim()) {
        form.append('additionalNotes', additionalNotes.trim());
      }
      for (const file of evidenceFiles) {
        form.append('evidence', file);
      }

      await api.post(`${endpoint}/${txId}/disputes`, form);
      await onSubmitted();
      setDisputeRef(generateDisputeRef());
      setSubmitted(true);
    } catch (e: unknown) {
      const message =
        typeof e === 'object' && e !== null && 'response' in e
          ? (
              e as {
                response?: { data?: { message?: string | string[] } };
              }
            ).response?.data?.message
          : undefined;

      if (Array.isArray(message)) {
        setError(message.join(', '));
      } else if (typeof message === 'string') {
        setError(message);
      } else {
        setError('Unable to submit dispute. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40 backdrop-blur-sm">
        <div className="bg-white rounded-2xl shadow-2xl w-full max-w-lg p-6 sm:p-8 text-center">
          <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto mb-5">
            <CheckCircle size={32} className="text-primary" />
          </div>
          <h2 className="text-xl font-bold text-black mb-2">
            Dispute Filed Successfully
          </h2>
          <p className="text-sm text-neutral-4 mb-4">
            Your dispute reference:{' '}
            <span className="font-bold text-black">#{disputeRef}</span>
          </p>
          <div className="bg-neutral-9 rounded-lg p-4 mb-6 text-left space-y-2">
            <p className="text-sm text-neutral-3">
              Our support team will review your case and contact you within{' '}
              <span className="font-semibold text-black">2 business days</span>{' '}
              via email or phone.
            </p>
            <p className="text-sm text-neutral-4">
              You can track the status of your dispute from your transaction
              page.
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-full bg-primary text-white text-sm font-semibold py-3 rounded-lg hover:bg-primary/90 transition-colors"
          >
            Back to Transaction
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/40 backdrop-blur-sm">
      <div className="bg-white w-full sm:max-w-2xl sm:rounded-2xl rounded-t-2xl shadow-2xl max-h-[95vh] sm:max-h-[85vh] flex flex-col">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-7 shrink-0">
          <div>
            <h2 className="text-base font-bold text-black">Raise a Dispute</h2>
            <p className="text-[11px] text-neutral-5 mt-0.5">
              {role === 'seller' ? 'Seller' : 'Dealer'} submission
            </p>
          </div>
          <button
            disabled={submitting}
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-neutral-8 transition-colors"
          >
            <X size={18} className="text-neutral-4" />
          </button>
        </div>

        {origin === 'verification' && (
          <div className="mx-5 mt-4 bg-accent-orange/10 border border-accent-orange/20 rounded-lg px-3 py-2">
            <p className="text-xs font-semibold text-accent-orange">
              Linked to verification step
            </p>
            <p className="text-[11px] text-neutral-5 mt-0.5">
              You opened this dispute via Reject during verification. Cancelling
              this wizard keeps verification unchanged.
            </p>
          </div>
        )}

        <div className="px-5 pt-4 pb-2 shrink-0">
          <div className="flex items-center justify-center gap-0">
            {DISPUTE_STEPS.map((s, i) => {
              const StepIcon = s.icon;
              const isActive = i === step;
              const isDone = i < step;
              return (
                <div key={s.label} className="flex items-center">
                  <div className="flex flex-col items-center gap-1 min-w-20">
                    <div
                      className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                        isDone
                          ? 'bg-primary text-white'
                          : isActive
                            ? 'bg-primary text-white'
                            : 'border-2 border-neutral-6 text-neutral-5'
                      }`}
                    >
                      {isDone ? (
                        <CheckCircle size={16} />
                      ) : (
                        <StepIcon size={14} />
                      )}
                    </div>
                    <span
                      className={`text-[10px] font-semibold ${isActive || isDone ? 'text-black' : 'text-neutral-5'}`}
                    >
                      {s.label}
                    </span>
                  </div>
                  {i < DISPUTE_STEPS.length - 1 && (
                    <div
                      className={`w-10 sm:w-16 h-0.5 mb-4 ${isDone ? 'bg-primary' : 'bg-neutral-7'}`}
                    />
                  )}
                </div>
              );
            })}
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-4">
          {step === 0 && (
            <>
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
                  {issueCategories.map((category) => (
                    <option key={category} value={category}>
                      {category}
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
                  placeholder="Please provide as much detail as possible about the issue (min. 20 characters)..."
                  rows={4}
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary resize-none"
                />
                <p
                  className={`text-[11px] mt-1 ${description.length >= 20 ? 'text-neutral-5' : 'text-error'}`}
                >
                  {description.length}/20 characters minimum
                </p>
              </div>

              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-2">
                  What outcome would you prefer?
                </label>
                <div className="space-y-2">
                  {outcomeOptions.map((opt) => (
                    <button
                      type="button"
                      key={opt.value}
                      onClick={() => setPreferredOutcome(opt.value)}
                      className={`w-full flex items-center gap-3 p-3 rounded-lg border-2 cursor-pointer transition-all text-left ${
                        preferredOutcome === opt.value
                          ? 'border-primary bg-primary/5'
                          : 'border-neutral-7 hover:border-neutral-5'
                      }`}
                    >
                      <div
                        className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                          preferredOutcome === opt.value
                            ? 'border-primary'
                            : 'border-neutral-5'
                        }`}
                      >
                        {preferredOutcome === opt.value && (
                          <div className="w-2 h-2 rounded-full bg-primary" />
                        )}
                      </div>
                      <span className="text-sm text-black">{opt.label}</span>
                    </button>
                  ))}
                </div>
              </div>
            </>
          )}

          {step === 1 && (
            <>
              <div>
                <label className="text-xs font-semibold text-neutral-4 uppercase tracking-wide block mb-2">
                  Upload Evidence
                </label>
                <div className="border-2 border-dashed border-neutral-6 rounded-lg p-6 text-center">
                  <Upload size={28} className="text-neutral-5 mx-auto mb-2" />
                  <p className="text-sm text-neutral-4 mb-3">
                    Photos, screenshots, or documents to support your case
                  </p>
                  <label className="inline-flex items-center gap-2 bg-primary/10 text-primary text-sm font-semibold px-4 py-2 rounded-lg hover:bg-primary/15 transition-colors cursor-pointer">
                    <Camera size={16} />
                    Add Evidence
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      onChange={(e) => {
                        const files = Array.from(e.target.files ?? []);
                        if (files.length > 0) {
                          setEvidenceFiles((prev) => [...prev, ...files]);
                        }
                        e.currentTarget.value = '';
                      }}
                      className="hidden"
                    />
                  </label>
                </div>

                {evidenceFiles.length > 0 && (
                  <div className="mt-3 space-y-2">
                    {evidenceFiles.map((file, i) => (
                      <div
                        key={`${file.name}-${i}`}
                        className="flex items-center justify-between bg-neutral-9 rounded-lg px-3 py-2"
                      >
                        <div className="flex items-center gap-2">
                          <FileText size={14} className="text-primary" />
                          <span className="text-sm text-black">{file.name}</span>
                        </div>
                        <button
                          onClick={() => removeEvidence(i)}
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
                  Additional Reference{' '}
                  <span className="font-normal text-neutral-5">(optional)</span>
                </label>
                <textarea
                  value={additionalNotes}
                  onChange={(e) => setAdditionalNotes(e.target.value)}
                  rows={3}
                  placeholder="Order number, tracking ID, or other reference..."
                  className="w-full border border-neutral-7 rounded-lg px-3 py-2.5 text-sm text-black placeholder:text-neutral-6 focus:outline-none focus:border-primary"
                />
              </div>
            </>
          )}

          {step === 2 && (
            <>
              <h3 className="text-sm font-bold text-black uppercase tracking-wide">
                Review Your Dispute
              </h3>
              <div className="bg-neutral-9 rounded-lg divide-y divide-neutral-7">
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">
                    Issue
                  </p>
                  <p className="text-sm font-medium text-black">
                    {issueCategory}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">
                    Description
                  </p>
                  <p className="text-sm text-neutral-3 whitespace-pre-wrap">
                    {description}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">
                    Preferred Outcome
                  </p>
                  <p className="text-sm font-medium text-black">
                    {outcomeOptions.find(
                      (o) => o.value === preferredOutcome,
                    )?.label ?? preferredOutcome}
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">
                    Evidence
                  </p>
                  <p className="text-sm text-neutral-3">
                    {evidenceFiles.length} file(s) attached
                  </p>
                </div>
                <div className="p-4">
                  <p className="text-[11px] text-neutral-5 uppercase tracking-wide mb-1">
                    Additional Notes
                  </p>
                  <p className="text-sm text-neutral-3 whitespace-pre-wrap">
                    {additionalNotes || 'None'}
                  </p>
                </div>
              </div>

              <label className="flex items-start gap-3 mt-4 cursor-pointer">
                <input
                  type="checkbox"
                  checked={agreed}
                  onChange={(e) => setAgreed(e.target.checked)}
                  className="mt-0.5 w-4 h-4 rounded border-neutral-6 text-primary focus:ring-primary/30"
                />
                <span className="text-sm text-neutral-4">
                  I confirm the information provided is accurate to the best of
                  my knowledge.
                </span>
              </label>
            </>
          )}

          {error && (
            <div className="bg-error/10 border border-error/20 rounded-lg p-3">
              <p className="text-sm text-error">{error}</p>
            </div>
          )}
        </div>

        <div className="px-5 py-4 border-t border-neutral-7 shrink-0 flex items-center justify-between gap-3">
          <button
            disabled={submitting || step === 0}
            onClick={() => setStep((s) => Math.max(0, s - 1))}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-neutral-4 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors disabled:opacity-40"
          >
            <ChevronLeft size={16} /> Back
          </button>

          {step < 2 ? (
            <button
              disabled={
                submitting ||
                (step === 0 ? !canProceedStep0 : !canProceedStep1)
              }
              onClick={() => setStep((s) => s + 1)}
              className="inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-40"
            >
              Next <ChevronRight size={16} />
            </button>
          ) : (
            <button
              disabled={submitting || !canSubmit}
              onClick={submit}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 transition-colors disabled:opacity-40"
            >
              {submitting ? 'Submitting...' : 'Submit Dispute'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
