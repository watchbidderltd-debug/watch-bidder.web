"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, XCircle } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';

interface TransactionEvent {
  id: string;
  event: string;
  actor: string;
  description: string;
  visibleTo: string | null;
  createdAt: string;
}

interface TransactionDetail {
  id: string;
  status: string;
  amount: number;
  cancellationReason: string | null;
  paymentStatus: string | null;
  fulfilmentMethod: string | null;
  trackingCarrier: string | null;
  trackingNumber: string | null;
  shippedAt: string | null;
  deliveredAt: string | null;
  disputeRaisedAt: string | null;
  completedAt: string | null;
  createdAt: string;
  updatedAt: string;
  auctionId: string;
  brand: string;
  model: string;
  audience: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  dealerId: string;
  dealerName: string;
  dealerEmail: string;
  events: TransactionEvent[];
}

function formatDate(str: string | null) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

function eventLabel(event: string) {
  const map: Record<string, string> = {
    deal_agreed: 'Deal agreed',
    fee_charged: 'Fee charged',
    frozen: 'Frozen',
    resumed: 'Resumed',
    cancelled: 'Cancelled',
    fulfilment_selected: 'Fulfilment selected',
    shipped: 'Shipped',
    delivered: 'Delivered',
    verified: 'Verified',
    completed: 'Completed',
    dispute_raised: 'Dispute raised',
  };
  return map[event] ?? event;
}

const TERMINAL_STATUSES = new Set(['cancelled', 'completed']);

export default function AdminTransactionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [tx, setTx] = useState<TransactionDetail | null>(null);
  const [loading, setLoading] = useState(true);

  const [cancelModal, setCancelModal] = useState(false);
  const [note, setNote] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [cancelError, setCancelError] = useState('');

  const load = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<TransactionDetail>(`/admin/transactions/${id}`);
      setTx(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, [id]);

  const handleCancel = async () => {
    setCancelling(true);
    setCancelError('');
    try {
      await api.post(`/admin/transactions/${id}/cancel`, { note: note.trim() || undefined });
      setCancelModal(false);
      setNote('');
      await load();
    } catch {
      setCancelError('Something went wrong. Please try again.');
    } finally {
      setCancelling(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-sm text-neutral-5">Loading…</p>
      </div>
    );
  }

  if (!tx) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-sm text-neutral-5">Transaction not found.</p>
        <Link href="/admin/transactions" className="text-sm font-medium text-primary hover:underline">
          Back to transactions
        </Link>
      </div>
    );
  }

  const canCancel = !TERMINAL_STATUSES.has(tx.status);

  return (
    <>
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/admin/transactions"
          className="inline-flex items-center gap-1 text-sm font-medium text-neutral-4 hover:text-black transition-colors mb-4"
        >
          <ArrowLeft size={15} /> Back to transactions
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-black">
                {tx.brand} {tx.model}
              </h1>
              <StatusBadge status={tx.status} />
            </div>
            <p className="mt-1 text-sm text-neutral-4 font-mono">{tx.id}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

        {/* Left: transaction info + activity log */}
        <div className="lg:col-span-2 space-y-5">

          {/* Transaction details */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Transaction Details
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <InfoItem label="Amount" value={`£${tx.amount.toLocaleString()}`} />
              <InfoItem label="Status" value={tx.status.replace(/_/g, ' ')} />
              <InfoItem label="Audience" value={tx.audience} />
              <InfoItem label="Fulfilment" value={tx.fulfilmentMethod ?? '—'} />
              <InfoItem label="Payment" value={tx.paymentStatus ?? '—'} />
              {tx.cancellationReason && (
                <InfoItem label="Cancel reason" value={tx.cancellationReason} />
              )}
              <InfoItem label="Created" value={formatDate(tx.createdAt)} />
              <InfoItem label="Updated" value={formatDate(tx.updatedAt)} />
              {tx.completedAt && (
                <InfoItem label="Completed" value={formatDate(tx.completedAt)} />
              )}
              {tx.disputeRaisedAt && (
                <InfoItem label="Dispute raised" value={formatDate(tx.disputeRaisedAt)} />
              )}
            </div>
          </div>

          {/* Shipping */}
          {(tx.trackingNumber || tx.shippedAt || tx.deliveredAt) && (
            <div className="rounded-xl border border-neutral-8 bg-white p-5">
              <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
                Shipping
              </h2>
              <div className="grid grid-cols-2 gap-4">
                {tx.trackingCarrier && <InfoItem label="Carrier" value={tx.trackingCarrier} />}
                {tx.trackingNumber && <InfoItem label="Tracking #" value={tx.trackingNumber} />}
                {tx.shippedAt && <InfoItem label="Shipped" value={formatDate(tx.shippedAt)} />}
                {tx.deliveredAt && <InfoItem label="Delivered" value={formatDate(tx.deliveredAt)} />}
              </div>
            </div>
          )}

          {/* Activity log */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Activity Log
            </h2>
            {tx.events.length === 0 ? (
              <p className="text-sm text-neutral-5">No events recorded.</p>
            ) : (
              <ol className="relative border-l border-neutral-8 ml-2 space-y-5">
                {tx.events.map((ev) => (
                  <li key={ev.id} className="ml-5">
                    <span className="absolute -left-1.5 mt-1 w-3 h-3 rounded-full bg-neutral-7 border border-neutral-6" />
                    <p className="text-[13px] font-semibold text-black">
                      {eventLabel(ev.event)}
                      <span className="ml-2 text-[11px] font-normal text-neutral-5 uppercase tracking-wide">
                        {ev.actor}
                      </span>
                    </p>
                    <p className="text-[13px] text-neutral-4 mt-0.5">{ev.description}</p>
                    <p className="text-[11px] text-neutral-5 mt-0.5">{formatDate(ev.createdAt)}</p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>

        {/* Right: parties + cancel */}
        <div className="space-y-5">

          {/* Seller */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Seller
            </h2>
            <p className="text-[13px] font-semibold text-black">{tx.sellerName}</p>
            <p className="text-[12px] text-neutral-4 mt-0.5">{tx.sellerEmail}</p>
            <Link
              href={`/admin/users/${tx.sellerId}`}
              className="mt-2 inline-block text-[12px] font-medium text-primary hover:underline"
            >
              View user
            </Link>
          </div>

          {/* Dealer */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Dealer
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

          {/* Cancel action */}
          {canCancel && (
            <div className="rounded-xl border border-neutral-8 bg-white p-5">
              <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-5">
                Admin Actions
              </h2>
              <p className="text-[13px] text-neutral-4 mb-3">
                Cancelling this transaction notifies both parties. No account or other transaction is affected.
              </p>
              <button
                onClick={() => setCancelModal(true)}
                className="flex items-center gap-1.5 rounded-lg border border-error/40 px-3 py-2 text-sm font-medium text-error transition-colors hover:bg-error/5"
              >
                <XCircle size={15} /> Cancel transaction
              </button>
            </div>
          )}

          {!canCancel && tx.status === 'cancelled' && (
            <div className="rounded-xl border border-neutral-8 bg-white p-5">
              <h2 className="mb-2 text-sm font-semibold uppercase tracking-wider text-neutral-5">
                Admin Actions
              </h2>
              <p className="text-[13px] text-neutral-5">
                Transaction is already cancelled.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* Cancel modal */}
      {cancelModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/40" onClick={() => { setCancelModal(false); setCancelError(''); }} />
          <div className="relative w-full max-w-md rounded-2xl bg-white p-6 shadow-xl font-montserrat">

            <div className="mb-4 inline-flex h-12 w-12 items-center justify-center rounded-full bg-error/10">
              <XCircle className="h-6 w-6 text-error" />
            </div>

            <h2 className="mb-2 text-lg font-semibold text-black">Cancel this transaction?</h2>
            <p className="mb-4 text-sm text-neutral-4">
              Both parties will be notified. This does not suspend either party's account.
            </p>

            <label className="block text-xs font-medium uppercase tracking-wider text-neutral-5 mb-1.5">
              Admin note (optional)
            </label>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Reason for cancellation…"
              rows={3}
              className="w-full rounded-lg border border-neutral-7 px-3 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none mb-4"
            />

            {cancelError && (
              <p className="mb-4 rounded-lg border border-error/20 bg-error/5 px-3 py-2 text-sm text-error">
                {cancelError}
              </p>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => { setCancelModal(false); setCancelError(''); }}
                disabled={cancelling}
                className="flex-1 rounded-lg border border-neutral-7 py-2.5 text-sm font-medium text-neutral-2 transition-colors hover:bg-neutral-9 disabled:opacity-50"
              >
                Keep transaction
              </button>
              <button
                onClick={handleCancel}
                disabled={cancelling}
                className="flex-1 rounded-lg bg-error py-2.5 text-sm font-medium text-white transition-colors hover:bg-error/90 disabled:opacity-50"
              >
                {cancelling ? 'Cancelling…' : 'Cancel transaction'}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function InfoItem({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-5">{label}</p>
      <p className="text-[13px] text-black mt-0.5">{value}</p>
    </div>
  );
}
