import { MessageSquare, AlertTriangle } from 'lucide-react';
import type { Transaction, TransactionEvent, Role } from '../types';
import { PHASE_BADGE } from '../constants';
import { phaseIndex, txNet, formatDateTime } from '../utils';
import { Card } from './Card';

export function Sidebar({
  tx,
  role,
  phases,
  displayPhase,
  events,
  onRaiseDispute,
  onNavigateMessages,
}: {
  tx: Transaction;
  role: Role;
  phases: { key: string; label: string }[];
  displayPhase: string;
  events: TransactionEvent[];
  onRaiseDispute: () => void;
  onNavigateMessages: () => void;
}) {
  const ci = phaseIndex(displayPhase, phases);
  const badgeClass = PHASE_BADGE[displayPhase] ?? 'bg-neutral-7 text-neutral-4';
  const isDisputed = !!tx.disputeRaisedAt || tx.status === 'disputed';
  const isFrozen = tx.status === 'frozen';
  const isCancelled = tx.status === 'cancelled';
  const statusLabel = isCancelled
    ? 'Cancelled'
    : isFrozen
      ? 'Paused'
      : isDisputed
        ? 'Disputed'
        : (phases[ci >= 0 ? ci : 0]?.label ?? displayPhase);
  const statusBadgeClass = isCancelled
    ? 'bg-error/10 text-error'
    : isFrozen
      ? 'bg-warning/10 text-warning'
      : isDisputed
        ? 'bg-error/10 text-error'
        : badgeClass;

  return (
    <div className="space-y-4">
      {/* Summary */}
      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">
          Transaction Summary
        </h3>
        <div className="space-y-3">
          {[
            { label: 'Watch', value: `${tx.brand} ${tx.model}` },
            {
              label: 'Amount',
              value: `£${(role === 'dealer' ? tx.amount : txNet(tx.amount, tx.audience)).toLocaleString()}`,
            },
            { label: 'Seller', value: tx.sellerName },
            { label: 'Dealer', value: tx.dealerName },
            {
              label: 'Fulfilment',
              value: tx.fulfilmentMethod
                ? tx.fulfilmentMethod === 'ship'
                  ? 'Ship by Post'
                  : 'Meet in Person'
                : 'Not selected',
            },
          ].map(({ label, value }) => (
            <div key={label} className="flex justify-between">
              <span className="text-xs text-neutral-5">{label}</span>
              <span className="text-xs font-semibold text-black text-right">
                {value}
              </span>
            </div>
          ))}
          <div className="flex justify-between items-center pt-1">
            <span className="text-xs text-neutral-5">Status</span>
            <span
              className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wide ${statusBadgeClass}`}
            >
              {statusLabel}
            </span>
          </div>
        </div>
      </Card>

      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">
          Actions
        </h3>
        <div className="space-y-2">
          <button
            onClick={onNavigateMessages}
            className="w-full flex items-center justify-center gap-2 bg-primary text-white text-sm font-semibold py-2.5 rounded-lg hover:bg-primary/90 transition-colors"
          >
            <MessageSquare size={16} />
            Message {role === 'seller' ? 'Dealer' : 'Seller'}
          </button>
          <button
            disabled={isDisputed || isFrozen}
            onClick={onRaiseDispute}
            className="w-full flex items-center justify-center gap-2 bg-white text-error border border-error text-sm font-semibold py-2.5 rounded-lg hover:bg-error/5 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
          >
            <AlertTriangle size={16} />
            {isDisputed ? 'Dispute Active' : 'Raise Dispute'}
          </button>
        </div>
      </Card>

      {/* Activity Log */}
      <Card>
        <h3 className="text-sm font-bold text-black uppercase tracking-wide mb-4">
          Activity Log
        </h3>
        <div className="space-y-3 max-h-72 overflow-y-scroll">
          {events.length === 0 ? (
            <p className="text-xs text-neutral-5">No events yet.</p>
          ) : (
            events.map((e) => (
              <div key={e.id} className="flex gap-2">
                <div className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                <div>
                  <p className="text-xs font-medium text-black leading-snug">
                    {e.description}
                  </p>
                  <p className="text-[11px] text-neutral-5">
                    {e.actor !== 'system' && (
                      <span className="capitalize">{e.actor} · </span>
                    )}
                    {formatDateTime(e.createdAt)}
                  </p>
                </div>
              </div>
            ))
          )}
        </div>
      </Card>
    </div>
  );
}
