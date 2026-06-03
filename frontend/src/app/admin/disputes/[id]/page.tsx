"use client";

import { useEffect, useState, useCallback } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  UserCheck,
  StickyNote,
  ExternalLink,
  FileText,
  X,
  Check,
  ChevronRight,
} from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';

// ── Types ────────────────────────────────────────────────────────────────────

interface InternalNote {
  text: string;
  adminId: string;
  adminName: string;
  createdAt: string;
}

interface RevisedPriceProposal {
  amount: number;
  reason: string;
  photoUrls: string[];
  proposedAt: string;
  status: 'pending' | 'withdrawn';
}

interface Transaction {
  id: string;
  status: string;
  amount: number;
  fulfilmentMethod: string | null;
  revisedPriceProposal: RevisedPriceProposal | null;
  createdAt: string;
  sellerId: string;
  dealerId: string;
  brand: string;
  model: string;
  audience: string;
  sellerName: string;
  sellerEmail: string;
  dealerName: string;
  dealerEmail: string;
}

interface DisputeDetail {
  id: string;
  status: string;
  issueCategory: string;
  description: string;
  preferredOutcome: string;
  additionalNotes: string | null;
  evidenceUrls: string[];
  createdAt: string;
  claimedBy: string | null;
  claimedAt: string | null;
  claimedByName: string | null;
  internalNotes: InternalNote[];
  resolvedAt: string | null;
  resolutionOutcome: string | null;
  resolutionNote: string | null;
  resolvedBy: string | null;
  resolutionPrice: number | null;
  transactionId: string;
  submitterId: string;
  submitterName: string;
  submitterRole: string;
  transaction: Transaction;
  conversationId: string | null;
  claimedByMe: boolean;
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmt(str: string | null) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function fmtDate(str: string | null) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

const TX_STEPS: { key: string; label: string }[] = [
  { key: 'pending', label: 'Deal Agreed' },
  { key: 'fulfilment_selected', label: 'Fulfilment' },
  { key: 'shipping', label: 'Shipping' },
  { key: 'delivery', label: 'Delivery' },
  { key: 'verification', label: 'Verification' },
  { key: 'payment', label: 'Payment' },
  { key: 'completed', label: 'Complete' },
];

function currentStepIndex(status: string): number {
  const map: Record<string, number> = {
    pending: 0,
    deal_agreed: 0,
    fulfilment_selected: 1,
    shipping: 2,
    delivery: 3,
    verification: 4,
    payment: 5,
    completed: 6,
  };
  return map[status] ?? 0;
}

function isPdf(url: string) {
  return url.toLowerCase().includes('.pdf');
}

function resolutionOutcomeLabel(outcome: string | null) {
  const map: Record<string, string> = {
    cancel: 'Cancel transaction',
    complete: 'Mark completed',
    resume: 'Resume transaction',
  };
  return outcome ? (map[outcome] ?? outcome) : '—';
}

type ResolveOutcome = 'cancel' | 'complete' | 'resume';

const RESOLVE_OPTIONS: { value: ResolveOutcome; label: string; hint: string }[] =
  [
    {
      value: 'resume',
      label: 'Resume transaction',
      hint: 'Clear the dispute and let the transaction continue from its current step.',
    },
    {
      value: 'complete',
      label: 'Mark transaction completed',
      hint: 'Finalise the transaction as completed and charge completion fees.',
    },
    {
      value: 'cancel',
      label: 'Cancel transaction',
      hint: 'Terminate the transaction. Both parties are emailed.',
    },
  ];

// ── Sub-components ────────────────────────────────────────────────────────────

function InfoRow({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-5 mb-0.5">
        {label}
      </p>
      <div className="text-[13px] text-black">{value}</div>
    </div>
  );
}

function Card({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl border border-neutral-8 bg-white p-5">
      <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-neutral-5">
        {title}
      </h2>
      {children}
    </div>
  );
}

function Lightbox({
  src,
  onClose,
}: {
  src: string;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
      onClick={onClose}
    >
      <button
        className="absolute top-4 right-4 text-white/70 hover:text-white"
        onClick={onClose}
      >
        <X size={24} />
      </button>
      <img
        src={src}
        alt="Evidence"
        className="max-w-full max-h-full rounded-lg object-contain"
        onClick={(e) => e.stopPropagation()}
      />
    </div>
  );
}

function StepCounter({ status }: { status: string }) {
  const effectiveStatus =
    status === 'frozen' ? 'pending' : status;
  const activeIdx = currentStepIndex(effectiveStatus);

  return (
    <div className="flex items-center gap-0 overflow-x-auto">
      {TX_STEPS.map((step, i) => {
        const done = i < activeIdx;
        const active = i === activeIdx;
        return (
          <div key={step.key} className="flex items-center shrink-0">
            <div className="flex flex-col items-center gap-1">
              <div
                className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${
                  done
                    ? 'bg-success text-white'
                    : active
                      ? 'bg-primary text-white'
                      : 'bg-neutral-8 text-neutral-5'
                }`}
              >
                {done ? <Check size={10} /> : i + 1}
              </div>
              <span
                className={`text-[10px] font-medium whitespace-nowrap ${
                  active ? 'text-primary' : done ? 'text-success' : 'text-neutral-5'
                }`}
              >
                {step.label}
              </span>
            </div>
            {i < TX_STEPS.length - 1 && (
              <div
                className={`w-6 h-0.5 mb-4 shrink-0 ${done ? 'bg-success' : 'bg-neutral-8'}`}
              />
            )}
          </div>
        );
      })}
    </div>
  );
}

function ConversationModal({
  txId,
  onClose,
  sellerName,
  dealerName,
}: {
  txId: string;
  onClose: () => void;
  sellerName: string;
  dealerName: string;
}) {
  const [messages, setMessages] = useState<
    { id: string; text: string; createdAt: string; senderId: string; senderName: string; senderRole: string }[]
  >([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<{ messages: typeof messages }>(`/admin/transactions/${txId}/conversation`)
      .then(({ data }) => setMessages(data.messages))
      .finally(() => setLoading(false));
  }, [txId]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />
      <div className="relative w-full max-w-lg max-h-[80vh] flex flex-col rounded-2xl bg-white shadow-xl font-montserrat overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-neutral-8 shrink-0">
          <div>
            <h2 className="text-[15px] font-semibold text-black">Conversation</h2>
            <p className="text-[12px] text-neutral-5 mt-0.5">
              {sellerName} & {dealerName} · read-only
            </p>
          </div>
          <button onClick={onClose} className="text-neutral-4 hover:text-black transition-colors">
            <X size={18} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-5 space-y-3">
          {loading ? (
            <p className="text-sm text-neutral-5 text-center py-8">Loading…</p>
          ) : messages.length === 0 ? (
            <p className="text-sm text-neutral-5 text-center py-8">No messages.</p>
          ) : (
            messages.map((m) => (
              <div key={m.id} className="space-y-0.5">
                <div className="flex items-baseline gap-2">
                  <span className="text-[12px] font-semibold text-black">{m.senderName}</span>
                  <span className="text-[11px] text-neutral-5 capitalize">{m.senderRole}</span>
                  <span className="text-[11px] text-neutral-5 ml-auto">{fmt(m.createdAt)}</span>
                </div>
                <p className="text-[13px] text-neutral-3 bg-neutral-9 rounded-lg px-3 py-2">
                  {m.text}
                </p>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
}

// ── Main page ─────────────────────────────────────────────────────────────────

export default function AdminDisputeDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [dispute, setDispute] = useState<DisputeDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const [lightbox, setLightbox] = useState<string | null>(null);
  const [showConv, setShowConv] = useState(false);

  // Claim state
  const [claiming, setClaiming] = useState(false);
  const [claimError, setClaimError] = useState('');
  const [showTakeoverConfirm, setShowTakeoverConfirm] = useState(false);

  // Note state
  const [noteText, setNoteText] = useState('');
  const [addingNote, setAddingNote] = useState(false);
  const [noteError, setNoteError] = useState('');

  // Resolve state
  const [showResolve, setShowResolve] = useState(false);
  const [resolveOutcome, setResolveOutcome] = useState<ResolveOutcome | null>(
    null,
  );
  const [resolveNote, setResolveNote] = useState('');
  const [resolving, setResolving] = useState(false);
  const [resolveError, setResolveError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data } = await api.get<DisputeDetail>(`/admin/disputes/${id}`);
      setDispute(data);
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => { void load(); }, [load]);

  const handleClaim = async (force = false) => {
    setClaiming(true);
    setClaimError('');
    try {
      await api.post(`/admin/disputes/${id}/claim`, { force });
      setShowTakeoverConfirm(false);
      await load();
    } catch (err: unknown) {
      const status = (err as { response?: { status?: number } })?.response?.status;
      if (status === 409 && !force) {
        setShowTakeoverConfirm(true);
      } else {
        setClaimError('Something went wrong. Please try again.');
      }
    } finally {
      setClaiming(false);
    }
  };

  const handleResolve = async () => {
    if (!resolveOutcome) return;
    setResolving(true);
    setResolveError('');
    try {
      await api.post(`/admin/disputes/${id}/resolve`, {
        outcome: resolveOutcome,
        note: resolveNote.trim() || undefined,
      });
      setShowResolve(false);
      setResolveOutcome(null);
      setResolveNote('');
      await load();
    } catch {
      setResolveError('Failed to resolve dispute. Please try again.');
    } finally {
      setResolving(false);
    }
  };

  const handleAddNote = async () => {
    if (!noteText.trim()) return;
    setAddingNote(true);
    setNoteError('');
    try {
      await api.post(`/admin/disputes/${id}/notes`, { text: noteText.trim() });
      setNoteText('');
      await load();
    } catch {
      setNoteError('Failed to save note. Please try again.');
    } finally {
      setAddingNote(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-sm text-neutral-5">Loading…</p>
      </div>
    );
  }

  if (!dispute) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-sm text-neutral-5">Dispute not found.</p>
        <Link href="/admin/disputes" className="text-sm font-medium text-primary hover:underline">
          Back to disputes
        </Link>
      </div>
    );
  }

  const tx = dispute.transaction;
  const isResolved = dispute.status === 'resolved';
  const hasRevisedPrice = tx.revisedPriceProposal !== null;
  const isD2D = tx.audience === 'dealers';

  return (
    <>
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/admin/disputes"
          className="inline-flex items-center gap-1 text-sm font-medium text-neutral-4 hover:text-black transition-colors mb-4"
        >
          <ArrowLeft size={15} /> Back to disputes
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-black">
                {tx.brand} {tx.model}
              </h1>
              <StatusBadge status={dispute.status} />
              {isD2D && (
                <span className="inline-flex items-center px-2 py-0.5 text-[11px] font-bold tracking-wide rounded-full bg-primary/10 text-primary">
                  D2D
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-neutral-4 font-mono">
              DSP-{dispute.id.slice(0, 8).toUpperCase()}
            </p>
          </div>
          <div className="text-[13px] text-neutral-4 space-y-0.5 sm:text-right">
            <p>Filed {fmt(dispute.createdAt)}</p>
            <p>
              by{' '}
              <span className="font-medium text-black capitalize">
                {dispute.submitterRole}
              </span>{' '}
              {dispute.submitterName}
            </p>
            <p>
              Claimed by{' '}
              <span className="font-medium text-black">
                {dispute.claimedByName ?? 'Unclaimed'}
              </span>
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left column */}
        <div className="lg:col-span-2 space-y-5">

          {/* Context block */}
          <Card title="Dispute Context">
            <div className="space-y-4">
              {/* Original agreed price */}
              <div className="rounded-lg bg-neutral-9 px-4 py-3">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-5 mb-1">
                  Original agreed price
                </p>
                <p className="text-[22px] font-bold text-black">
                  £{tx.amount.toLocaleString()}
                </p>
              </div>

              {/* Revised price proposal — only for re-evaluation disputes */}
              {hasRevisedPrice && tx.revisedPriceProposal && (
                <div className="rounded-lg border border-neutral-8 px-4 py-3 space-y-2">
                  <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-5">
                    Revised price proposed by dealer
                  </p>
                  <div className="flex items-baseline gap-3">
                    <p className="text-[20px] font-bold text-black">
                      £{tx.revisedPriceProposal.amount.toLocaleString()}
                    </p>
                    <span className="text-[12px] text-neutral-5">
                      {fmtDate(tx.revisedPriceProposal.proposedAt)}
                    </span>
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        tx.revisedPriceProposal.status === 'withdrawn'
                          ? 'text-neutral-4 bg-neutral-8'
                          : 'text-warning bg-warning/10'
                      }`}
                    >
                      {tx.revisedPriceProposal.status}
                    </span>
                  </div>
                  {tx.revisedPriceProposal.reason && (
                    <p className="text-[13px] text-neutral-3">
                      {tx.revisedPriceProposal.reason}
                    </p>
                  )}
                  {tx.revisedPriceProposal.photoUrls.length > 0 && (
                    <div className="flex gap-2 flex-wrap">
                      {tx.revisedPriceProposal.photoUrls.map((url) => (
                        <button
                          key={url}
                          onClick={() => setLightbox(url)}
                          className="w-16 h-16 rounded-lg overflow-hidden border border-neutral-7 hover:opacity-80 transition-opacity"
                        >
                          <img src={url} alt="" className="w-full h-full object-cover" />
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              )}

              {/* Filing reason */}
              <div className="rounded-lg border border-neutral-8 px-4 py-3 space-y-2">
                <p className="text-[11px] font-semibold uppercase tracking-wider text-neutral-5">
                  Filing reason
                </p>
                <p className="text-[13px] text-neutral-3">{dispute.description}</p>
                {dispute.additionalNotes && (
                  <p className="text-[12px] text-neutral-4 italic">
                    {dispute.additionalNotes}
                  </p>
                )}
                <div className="flex flex-wrap gap-2 pt-1">
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-neutral-8 text-neutral-4">
                    {dispute.issueCategory.replace(/_/g, ' ')}
                  </span>
                  <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-neutral-8 text-neutral-4">
                    Outcome: {dispute.preferredOutcome.replace(/_/g, ' ')}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* Transaction snapshot */}
          <Card title="Transaction Snapshot">
            <div className="mb-5">
              <StepCounter status={tx.status} />
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
              <InfoRow label="Agreed price" value={`£${tx.amount.toLocaleString()}`} />
              <InfoRow label="Fulfilment" value={tx.fulfilmentMethod ?? '—'} />
              <InfoRow label="Started" value={fmtDate(tx.createdAt)} />
              <InfoRow label="Tx status" value={<StatusBadge status={tx.status} />} />
            </div>
            <div className="mt-4">
              <Link
                href={`/admin/transactions/${tx.id}`}
                className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
              >
                View activity log <ExternalLink size={13} />
              </Link>
            </div>
          </Card>

          {/* Evidence */}
          <Card title="Evidence">
            {dispute.evidenceUrls.length === 0 ? (
              <p className="text-[13px] text-neutral-5">No evidence files submitted.</p>
            ) : (
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {dispute.evidenceUrls.map((url) =>
                  isPdf(url) ? (
                    <a
                      key={url}
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex flex-col items-center justify-center gap-2 rounded-lg border border-neutral-7 p-3 hover:bg-neutral-9 transition-colors aspect-square"
                    >
                      <FileText size={28} className="text-neutral-4" />
                      <span className="text-[10px] text-neutral-5 text-center leading-tight">
                        View PDF
                      </span>
                    </a>
                  ) : (
                    <button
                      key={url}
                      onClick={() => setLightbox(url)}
                      className="rounded-lg overflow-hidden border border-neutral-7 hover:opacity-80 transition-opacity aspect-square"
                    >
                      <img src={url} alt="Evidence" className="w-full h-full object-cover" />
                    </button>
                  ),
                )}
              </div>
            )}
            <p className="mt-3 text-[11px] text-neutral-5">
              Filed by {dispute.submitterName} ({dispute.submitterRole}) on {fmtDate(dispute.createdAt)}
            </p>
          </Card>

          {/* Quick links */}
          <Card title="Links">
            <div className="space-y-2">
              {dispute.conversationId ? (
                <button
                  onClick={() => setShowConv(true)}
                  className="inline-flex items-center gap-1.5 text-[13px] font-semibold text-primary hover:underline"
                >
                  View conversation <ExternalLink size={13} />
                </button>
              ) : (
                <p className="text-[13px] text-neutral-5">No conversation found between parties.</p>
              )}
            </div>
          </Card>

          {/* Internal notes */}
          <Card title="Internal Notes">
            {dispute.internalNotes.length === 0 ? (
              <p className="text-[13px] text-neutral-5 mb-4">No notes yet.</p>
            ) : (
              <ol className="space-y-3 mb-4">
                {dispute.internalNotes.map((note, i) => (
                  <li key={i} className="rounded-lg bg-neutral-9 px-4 py-3">
                    <div className="flex items-baseline justify-between gap-2 mb-1">
                      <span className="text-[12px] font-semibold text-black">{note.adminName}</span>
                      <span className="text-[11px] text-neutral-5">{fmt(note.createdAt)}</span>
                    </div>
                    <p className="text-[13px] text-neutral-3">{note.text}</p>
                  </li>
                ))}
              </ol>
            )}

            {!isResolved && (
              <div className="space-y-2">
                <textarea
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add an internal note…"
                  rows={3}
                  className="w-full rounded-lg border border-neutral-7 px-3 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                />
                {noteError && (
                  <p className="text-[12px] text-error">{noteError}</p>
                )}
                <button
                  onClick={handleAddNote}
                  disabled={addingNote || !noteText.trim()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-black transition-opacity hover:opacity-90 disabled:opacity-40"
                >
                  <StickyNote size={14} />
                  {addingNote ? 'Saving…' : 'Add note'}
                </button>
              </div>
            )}
          </Card>
        </div>

        {/* Right column */}
        <div className="space-y-5">

          {/* Parties */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-5">
              {isD2D ? 'Dealer (seller)' : 'Seller'}
            </h2>
            <p className="text-[13px] font-semibold text-black">{tx.sellerName}</p>
            <p className="text-[12px] text-neutral-4 mt-0.5">{tx.sellerEmail}</p>
            <Link
              href={isD2D ? `/admin/dealers?highlight=${tx.sellerId}` : `/admin/users/${tx.sellerId}`}
              className="mt-2 inline-block text-[12px] font-medium text-primary hover:underline"
            >
              {isD2D ? 'View dealer' : 'View user'}
            </Link>
          </div>

          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-3 text-[11px] font-semibold uppercase tracking-wider text-neutral-5">
              {isD2D ? 'Dealer (buyer)' : 'Dealer'}
            </h2>
            <p className="text-[13px] font-semibold text-black">{tx.dealerName}</p>
            <p className="text-[12px] text-neutral-4 mt-0.5">{tx.dealerEmail}</p>
            <Link
              href={`/admin/dealers?highlight=${tx.dealerId}`}
              className="mt-2 inline-block text-[12px] font-medium text-primary hover:underline"
            >
              View dealer
            </Link>
          </div>

          {/* Admin actions / Resolution summary */}
          {isResolved ? (
            <div className="rounded-xl border border-neutral-8 bg-white p-5">
              <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-neutral-5">
                Resolution
              </h2>
              <div className="space-y-3">
                <InfoRow
                  label="Outcome"
                  value={resolutionOutcomeLabel(dispute.resolutionOutcome)}
                />
                {dispute.resolutionPrice != null && (
                  <InfoRow
                    label="Resolved price"
                    value={`£${dispute.resolutionPrice.toLocaleString()}`}
                  />
                )}
                {dispute.resolutionNote && (
                  <InfoRow label="Note" value={dispute.resolutionNote} />
                )}
                <InfoRow
                  label="Resolved by"
                  value={dispute.resolvedBy ?? '—'}
                />
                <InfoRow
                  label="Resolved at"
                  value={fmt(dispute.resolvedAt)}
                />
              </div>
            </div>
          ) : (
            <div className="rounded-xl border border-neutral-8 bg-white p-5">
              <h2 className="mb-4 text-[11px] font-semibold uppercase tracking-wider text-neutral-5">
                Admin Actions
              </h2>
              <div className="space-y-2">
                <button
                  onClick={() => void handleClaim(false)}
                  disabled={claiming || dispute.claimedByMe}
                  className="w-full flex items-center gap-2 rounded-lg border border-neutral-7 px-3 py-2.5 text-[13px] font-medium text-black hover:bg-neutral-9 transition-colors disabled:opacity-50"
                >
                  <UserCheck size={15} className="text-primary shrink-0" />
                  {dispute.claimedByMe
                    ? 'Claimed by you'
                    : dispute.claimedBy
                      ? 'Take over claim'
                      : 'Claim dispute'}
                </button>

                {claimError && (
                  <p className="text-[12px] text-error">{claimError}</p>
                )}

                <button
                  onClick={() => setShowResolve(true)}
                  disabled={!dispute.claimedByMe}
                  title={
                    dispute.claimedByMe
                      ? undefined
                      : 'Claim this dispute to resolve it'
                  }
                  className="w-full flex items-center gap-2 rounded-lg bg-primary px-3 py-2.5 text-[13px] font-semibold text-black hover:opacity-90 transition-opacity disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={15} className="shrink-0" />
                  Resolve dispute
                </button>
                {!dispute.claimedByMe && (
                  <p className="text-[12px] text-neutral-5">
                    Claim this dispute to resolve it.
                  </p>
                )}
              </div>

              {dispute.claimedBy && dispute.claimedByName && (
                <p className="mt-3 text-[12px] text-neutral-5">
                  Claimed by{' '}
                  <span className="font-medium text-black">{dispute.claimedByName}</span>
                  {dispute.claimedAt && ` on ${fmtDate(dispute.claimedAt)}`}
                </p>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Lightbox */}
      {lightbox && <Lightbox src={lightbox} onClose={() => setLightbox(null)} />}

      {/* Conversation modal */}
      {showConv && (
        <ConversationModal
          txId={tx.id}
          onClose={() => setShowConv(false)}
          sellerName={tx.sellerName}
          dealerName={tx.dealerName}
        />
      )}

      {/* Resolve dispute */}
      {showResolve && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowResolve(false)}
          />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl font-montserrat">
            <h2 className="mb-1 text-[16px] font-semibold text-black">
              Resolve dispute
            </h2>
            <p className="mb-4 text-[13px] text-neutral-4">
              Choose how to close out{' '}
              <span className="font-medium text-black">
                {tx.brand} {tx.model}
              </span>
              .
            </p>

            <div className="space-y-2 mb-4">
              {RESOLVE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  onClick={() => setResolveOutcome(opt.value)}
                  className={`w-full text-left rounded-lg border px-3 py-2.5 transition-colors ${
                    resolveOutcome === opt.value
                      ? 'border-primary bg-primary/5'
                      : 'border-neutral-7 hover:bg-neutral-9'
                  }`}
                >
                  <p className="text-[13px] font-semibold text-black">
                    {opt.label}
                  </p>
                  <p className="text-[12px] text-neutral-5 mt-0.5">{opt.hint}</p>
                </button>
              ))}
            </div>

            <textarea
              value={resolveNote}
              onChange={(e) => setResolveNote(e.target.value)}
              placeholder="Resolution note (optional)…"
              rows={3}
              className="w-full rounded-lg border border-neutral-7 px-3 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none mb-3"
            />

            {resolveError && (
              <p className="mb-3 text-[12px] text-error">{resolveError}</p>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setShowResolve(false)}
                className="flex-1 rounded-lg border border-neutral-7 py-2.5 text-[13px] font-medium text-neutral-2 hover:bg-neutral-9 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleResolve()}
                disabled={resolving || !resolveOutcome}
                className="flex-1 rounded-lg bg-primary py-2.5 text-[13px] font-semibold text-black hover:opacity-90 transition-opacity disabled:opacity-40"
              >
                {resolving ? 'Resolving…' : 'Confirm'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Takeover confirmation */}
      {showTakeoverConfirm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/40"
            onClick={() => setShowTakeoverConfirm(false)}
          />
          <div className="relative w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl font-montserrat">
            <h2 className="mb-2 text-[16px] font-semibold text-black">Take over this dispute?</h2>
            <p className="mb-5 text-[13px] text-neutral-4">
              This dispute is already claimed by{' '}
              <strong className="text-black">{dispute.claimedByName}</strong>. Taking over
              will reassign it to you.
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowTakeoverConfirm(false)}
                className="flex-1 rounded-lg border border-neutral-7 py-2.5 text-[13px] font-medium text-neutral-2 hover:bg-neutral-9 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleClaim(true)}
                disabled={claiming}
                className="flex-1 rounded-lg bg-primary py-2.5 text-[13px] font-semibold text-black hover:opacity-90 transition-opacity disabled:opacity-50"
              >
                {claiming ? 'Claiming…' : 'Take over'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
