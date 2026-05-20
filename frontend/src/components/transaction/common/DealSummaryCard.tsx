import Image from 'next/image';
import Link from 'next/link';
import { Package, Watch } from 'lucide-react';
import type { Transaction, Role } from '../types';
import { txNet, formatDate } from '../utils';
import { Card } from './Card';

export function DealSummaryCard({
  tx,
  role,
}: {
  tx: Transaction;
  role: Role;
}) {
  const watchName = `${tx.brand} ${tx.model}${tx.reference ? ' ' + tx.reference : ''}`;
  const otherPartyLabel = role === 'seller' ? 'Dealer' : 'Seller';
  const otherPartyName = role === 'seller' ? tx.dealerName : tx.sellerName;

  return (
    <Card title="Deal Summary" icon={Package}>
      <div className="flex flex-col sm:flex-row gap-4 sm:gap-5">
        <div className="relative w-full sm:w-28 h-28 rounded-lg bg-neutral-8 overflow-hidden shrink-0">
          {tx.photos[0] ? (
            <Image
              src={tx.photos[0]}
              alt={watchName}
              fill
              className="object-contain"
            />
          ) : (
            <div className="absolute inset-0 flex items-center justify-center">
              <Watch size={32} className="text-neutral-5" />
            </div>
          )}
        </div>
        <div className="flex-1 space-y-1">
          <h4 className="text-base font-bold text-black">{watchName}</h4>
          <p className="text-sm text-neutral-4">Accepted Bid</p>
          <p className="text-xl font-extrabold text-black">
            £
            {(role === 'dealer'
              ? tx.amount
              : txNet(tx.amount, tx.audience)
            ).toLocaleString()}
          </p>
          <div className="flex flex-wrap gap-4 sm:gap-6 pt-1">
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
                {otherPartyLabel}
              </p>
              <p className="text-sm font-semibold text-black">
                {otherPartyName}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wide">
                Date Agreed
              </p>
              <p className="text-sm font-semibold text-black">
                {formatDate(tx.createdAt)}
              </p>
            </div>
            {role === 'seller' && (
              <div className="flex items-end">
                <Link
                  href={`/seller/listings/${tx.auctionId}`}
                  className="text-xs font-semibold text-primary hover:underline"
                >
                  View Listing →
                </Link>
              </div>
            )}
          </div>
        </div>
      </div>
    </Card>
  );
}
