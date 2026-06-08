"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';
import CopyableId from '@/components/admin/CopyableId';

interface BidDetail {
  id: string;
  auctionId: string;
  amount: number;
  status: string;
  cancellationReason: string | null;
  createdAt: string;
  dealerId: string;
  dealerName: string;
  dealerEmail: string;
  dealerBusinessName: string | null;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  audience: string;
  auctionStatus: string;
  auctionEndsAt: string;
  auctionCreatedAt: string;
  auctionCancellationReason: string | null;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  outcome: string;
  transactionId: string | null;
  transactionStatus: string | null;
  transactionAmount: number | null;
  transactionCreatedAt: string | null;
}

function formatDate(str: string | null) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

export default function AdminBidDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [bid, setBid] = useState<BidDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoading(true);
      try {
        const { data } = await api.get<BidDetail>(`/admin/bids/${id}`);
        if (active) setBid(data);
      } catch {
        // 404 / fetch failure — leave bid null so the not-found state renders.
        if (active) setBid(null);
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-sm text-neutral-5">Loading…</p>
      </div>
    );
  }

  if (!bid) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-sm text-neutral-5">Bid not found.</p>
        <Link href="/admin/bids" className="text-sm font-medium text-primary hover:underline">
          Back to bid oversight
        </Link>
      </div>
    );
  }

  return (
    <>
      {/* Header */}
      <div className="mb-6">
        <Link
          href="/admin/bids"
          className="inline-flex items-center gap-1 text-sm font-medium text-neutral-4 hover:text-black transition-colors mb-4"
        >
          <ArrowLeft size={15} /> Back to bid oversight
        </Link>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-black">
            {bid.brand} {bid.model}
          </h1>
          <StatusBadge status={bid.outcome} />
        </div>
        <p className="mt-1 text-sm text-neutral-4 font-mono">{bid.id}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

        {/* Left: bid + auction context */}
        <div className="lg:col-span-2 space-y-5">

          {/* Bid details */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Bid Details
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <InfoItem label="Amount" value={`£${bid.amount.toLocaleString()}`} />
              <InfoItem label="Outcome" value={bid.outcome} />
              <InfoItem label="Bid status" value={bid.status.replace(/_/g, ' ')} />
              <InfoItem label="Placed" value={formatDate(bid.createdAt)} />
              {bid.cancellationReason && (
                <InfoItem label="Cancel reason" value={bid.cancellationReason} />
              )}
            </div>
          </div>

          {/* Auction context */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Auction Context
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <InfoItem label="Auction ID" value={bid.auctionId} mono />
              <InfoItem label="Auction status" value={bid.auctionStatus.replace(/_/g, ' ')} />
              <InfoItem label="Brand" value={bid.brand} />
              <InfoItem label="Model" value={bid.model} />
              <InfoItem label="Reference" value={bid.reference || '—'} />
              <InfoItem label="Serial" value={bid.serial || '—'} />
              <InfoItem label="Year" value={bid.year || '—'} />
              <InfoItem label="Condition" value={bid.condition} />
              <InfoItem label="Audience" value={bid.audience} />
              <InfoItem label="Listed" value={formatDate(bid.auctionCreatedAt)} />
              <InfoItem label="Ends" value={formatDate(bid.auctionEndsAt)} />
              {bid.auctionCancellationReason && (
                <InfoItem label="Auction cancel reason" value={bid.auctionCancellationReason} />
              )}
            </div>
          </div>

          {/* Resulting transaction */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Resulting Transaction
            </h2>
            {bid.transactionId ? (
              <>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-5">
                      Transaction ID
                    </p>
                    <CopyableId id={bid.transactionId} />
                  </div>
                  <InfoItem label="Status" value={(bid.transactionStatus ?? '—').replace(/_/g, ' ')} />
                  <InfoItem
                    label="Amount"
                    value={bid.transactionAmount != null ? `£${bid.transactionAmount.toLocaleString()}` : '—'}
                  />
                  <InfoItem label="Created" value={formatDate(bid.transactionCreatedAt)} />
                </div>
                <Link
                  href={`/admin/transactions/${bid.transactionId}`}
                  className="mt-3 inline-block text-[13px] font-medium text-primary hover:underline"
                >
                  View transaction
                </Link>
              </>
            ) : (
              <p className="text-sm text-neutral-5">
                This bid did not result in a transaction.
              </p>
            )}
          </div>
        </div>

        {/* Right: dealer + seller */}
        <div className="space-y-5">

          {/* Dealer */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Dealer
            </h2>
            <p className="text-[13px] font-semibold text-black">
              {bid.dealerBusinessName || bid.dealerName}
            </p>
            {bid.dealerBusinessName && (
              <p className="text-[12px] text-neutral-4 mt-0.5">{bid.dealerName}</p>
            )}
            <p className="text-[12px] text-neutral-4 mt-0.5">{bid.dealerEmail}</p>
            <Link
              href={`/admin/dealers?highlight=${bid.dealerId}`}
              className="mt-2 inline-block text-[12px] font-medium text-primary hover:underline"
            >
              View dealer
            </Link>
          </div>

          {/* Seller */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Seller
            </h2>
            <p className="text-[13px] font-semibold text-black">{bid.sellerName}</p>
            <p className="text-[12px] text-neutral-4 mt-0.5">{bid.sellerEmail}</p>
            <Link
              href={`/admin/users/${bid.sellerId}`}
              className="mt-2 inline-block text-[12px] font-medium text-primary hover:underline"
            >
              View user
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}

function InfoItem({ label, value, mono }: { label: string; value: string; mono?: boolean }) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-5">{label}</p>
      <p className={`text-[13px] text-black mt-0.5 ${mono ? 'font-mono break-all' : ''}`}>{value}</p>
    </div>
  );
}
