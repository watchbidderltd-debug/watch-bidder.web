"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';
import CopyableId from '@/components/admin/CopyableId';

interface AuctionBid {
  id: string;
  amount: number;
  status: string;
  createdAt: string;
  dealerId: string;
  dealerName: string;
  dealerEmail: string;
  dealerBusinessName: string | null;
}

interface AuctionDetail {
  id: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  hasBox: boolean;
  hasPapers: boolean;
  description: string;
  aiValuationMin: number;
  aiValuationMax: number;
  audience: string;
  status: string;
  cancellationReason: string | null;
  photos: string[];
  endsAt: string;
  createdAt: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  bids: AuctionBid[];
  transaction: {
    id: string;
    status: string;
    amount: number;
    createdAt: string;
  } | null;
}

function formatDate(str: string | null) {
  if (!str) return '—';
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function AdminAuctionDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [auction, setAuction] = useState<AuctionDetail | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    api
      .get<AuctionDetail>(`/admin/auctions/${id}`)
      .then(({ data }) => {
        if (active) setAuction(data);
      })
      .catch(() => {
        if (active) setAuction(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-sm text-neutral-5">Loading…</p>
      </div>
    );
  }

  if (!auction) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-sm text-neutral-5">Auction not found.</p>
        <Link
          href="/admin/dashboard"
          className="text-sm font-medium text-primary hover:underline"
        >
          Back to dashboard
        </Link>
      </div>
    );
  }

  return (
    <>
      {/* Header */}
      <div className="mb-6">
        <button
          onClick={() => history.back()}
          className="inline-flex items-center gap-1 text-sm font-medium text-neutral-4 hover:text-black transition-colors mb-4"
        >
          <ArrowLeft size={15} /> Back
        </button>
        <div className="flex items-center gap-3">
          <h1 className="text-2xl font-bold text-black">
            {auction.brand} {auction.model}
          </h1>
          <StatusBadge status={auction.status} />
        </div>
        <p className="mt-1 text-sm text-neutral-4 font-mono">{auction.id}</p>
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Left: watch + bids */}
        <div className="lg:col-span-2 space-y-5">
          {/* Watch details */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Watch Details
            </h2>
            <div className="grid grid-cols-2 gap-4">
              <InfoItem label="Brand" value={auction.brand} />
              <InfoItem label="Model" value={auction.model} />
              <InfoItem label="Reference" value={auction.reference || '—'} />
              <InfoItem label="Serial" value={auction.serial || '—'} />
              <InfoItem label="Year" value={auction.year || '—'} />
              <InfoItem label="Condition" value={auction.condition} />
              <InfoItem label="Box" value={auction.hasBox ? 'Yes' : 'No'} />
              <InfoItem label="Papers" value={auction.hasPapers ? 'Yes' : 'No'} />
              <InfoItem
                label="AI valuation"
                value={`£${auction.aiValuationMin.toLocaleString()} – £${auction.aiValuationMax.toLocaleString()}`}
              />
              <InfoItem label="Audience" value={auction.audience} />
              <InfoItem label="Listed" value={formatDate(auction.createdAt)} />
              <InfoItem label="Ends" value={formatDate(auction.endsAt)} />
              {auction.cancellationReason && (
                <InfoItem
                  label="Cancel reason"
                  value={auction.cancellationReason}
                />
              )}
            </div>
            {auction.description && (
              <div className="mt-4">
                <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-5">
                  Description
                </p>
                <p className="text-[13px] text-black mt-0.5 whitespace-pre-wrap">
                  {auction.description}
                </p>
              </div>
            )}
          </div>

          {/* Bids */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Bids ({auction.bids.length})
            </h2>
            {auction.bids.length === 0 ? (
              <p className="text-sm text-neutral-5">No bids placed.</p>
            ) : (
              <div className="space-y-2">
                {auction.bids.map((bid) => (
                  <Link
                    key={bid.id}
                    href={`/admin/bids/${bid.id}`}
                    className="flex items-center justify-between gap-3 rounded-lg border border-neutral-8 px-3 py-2.5 hover:bg-neutral-9 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-[13px] font-semibold text-black truncate">
                        {bid.dealerBusinessName || bid.dealerName}
                      </p>
                      <p className="text-[11px] text-neutral-4 truncate">
                        {bid.dealerEmail} · {formatDate(bid.createdAt)}
                      </p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="text-[13px] font-semibold text-black">
                        £{bid.amount.toLocaleString()}
                      </span>
                      <StatusBadge status={bid.status} />
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Right: seller + transaction */}
        <div className="space-y-5">
          {/* Seller */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Seller
            </h2>
            <p className="text-[13px] font-semibold text-black">
              {auction.sellerName}
            </p>
            <p className="text-[12px] text-neutral-4 mt-0.5">
              {auction.sellerEmail}
            </p>
            <Link
              href={`/admin/users/${auction.sellerId}`}
              className="mt-2 inline-block text-[12px] font-medium text-primary hover:underline"
            >
              View seller
            </Link>
          </div>

          {/* Resulting transaction */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-3 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Resulting Transaction
            </h2>
            {auction.transaction ? (
              <>
                <div className="space-y-3">
                  <div>
                    <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-5">
                      Transaction ID
                    </p>
                    <CopyableId id={auction.transaction.id} />
                  </div>
                  <InfoItem
                    label="Status"
                    value={auction.transaction.status.replace(/_/g, ' ')}
                  />
                  <InfoItem
                    label="Amount"
                    value={`£${auction.transaction.amount.toLocaleString()}`}
                  />
                  <InfoItem
                    label="Created"
                    value={formatDate(auction.transaction.createdAt)}
                  />
                </div>
                <Link
                  href={`/admin/transactions/${auction.transaction.id}`}
                  className="mt-3 inline-block text-[13px] font-medium text-primary hover:underline"
                >
                  View transaction
                </Link>
              </>
            ) : (
              <p className="text-sm text-neutral-5">
                This auction has no transaction.
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
}

function InfoItem({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div>
      <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-5">
        {label}
      </p>
      <p
        className={`text-[13px] text-black mt-0.5 ${mono ? 'font-mono break-all' : ''}`}
      >
        {value}
      </p>
    </div>
  );
}
