import { CheckCircle } from 'lucide-react';
import type { Transaction, Role } from '../types';
import { txNet, formatDate, getMeetupEventDate } from '../utils';
import { Card } from '../common/Card';

export function CompletedTransactionSummaryCard({
  tx,
  role,
}: {
  tx: Transaction;
  role: Role;
}) {
  const otherPartyLabel = role === 'seller' ? 'Dealer' : 'Seller';
  const otherPartyName = role === 'seller' ? tx.dealerName : tx.sellerName;
  const fulfilmentLabel =
    tx.fulfilmentMethod === 'meetup' ? 'Meet in Person' : 'Ship by Post';
  const paymentDate = tx.shippedAt; // payment confirmed just before shipping
  const fulfilmentEvent =
    tx.fulfilmentMethod === 'meetup'
      ? getMeetupEventDate(tx.meetupDetails?.dateTime ?? null)
      : formatDate(tx.shippedAt);

  return (
    <Card title="Final Transaction Summary" icon={CheckCircle}>
      <p className="text-sm text-neutral-4 mb-4">
        This transaction is complete and now read-only.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="bg-neutral-9 rounded-lg px-3 py-2.5">
          <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
            Watch
          </p>
          <p className="text-sm font-semibold text-black">
            {tx.brand} {tx.model}
            {tx.reference ? ` ${tx.reference}` : ''}
          </p>
        </div>
        <div className="bg-neutral-9 rounded-lg px-3 py-2.5">
          <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
            Final Amount
          </p>
          <p className="text-sm font-semibold text-black">
            £{txNet(tx.amount, tx.audience).toLocaleString()}
          </p>
        </div>
        <div className="bg-neutral-9 rounded-lg px-3 py-2.5">
          <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
            Fulfilment Method
          </p>
          <p className="text-sm font-semibold text-black">{fulfilmentLabel}</p>
        </div>
        <div className="bg-neutral-9 rounded-lg px-3 py-2.5">
          <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
            {otherPartyLabel}
          </p>
          <p className="text-sm font-semibold text-black">{otherPartyName}</p>
        </div>
      </div>

      <div className="mt-4 border border-neutral-7 rounded-lg divide-y divide-neutral-7">
        {[
          { label: 'Deal Agreed', value: formatDate(tx.createdAt) },
          { label: 'Payment', value: formatDate(paymentDate) },
          {
            label: tx.fulfilmentMethod === 'meetup' ? 'Meetup' : 'Shipped',
            value: fulfilmentEvent,
          },
          { label: 'Completed', value: formatDate(tx.completedAt) },
        ].map((row) => (
          <div
            key={row.label}
            className="flex items-center justify-between px-3 py-2.5"
          >
            <span className="text-xs text-neutral-5">{row.label}</span>
            <span className="text-xs font-semibold text-black">
              {row.value}
            </span>
          </div>
        ))}
      </div>
    </Card>
  );
}
