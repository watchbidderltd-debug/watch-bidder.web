"use client";

import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Package } from 'lucide-react';
import api from '@/lib/api';

// ── Types ──────────────────────────────────────────────────────────────────

interface DealerBid {
  id: string;
  amount: number;
  status: string; // "active" | "accepted" | "declined" | "frozen"
  createdAt: string;
  auctionId: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  photos: string[];
  endsAt: string;
  auctionStatus: string; // "active" | "ended" | "sold" | "closed"
  transactionId: string | null;
}

type TabKey = 'Active' | 'Won' | 'Lost';

// ── Helpers ─────────────────────────────────────────────────────────────────

const fmt = (n: number) =>
  new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 0,
  }).format(n);

function timeAgo(dateStr: string) {
  const diffMin = Math.floor(
    (Date.now() - new Date(dateStr).getTime()) / 60000,
  );
  if (diffMin < 1) return 'just now';
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  return `${Math.floor(diffHrs / 24)}d ago`;
}

function getTimeRemaining(endsAt: string) {
  const diff = new Date(endsAt).getTime() - Date.now();
  if (diff <= 0) return 'Ended';
  const d = Math.floor(diff / 86400000);
  const h = Math.floor((diff / 3600000) % 24);
  const m = Math.floor((diff / 60000) % 60);
  return `${String(d).padStart(2, '0')}d ${String(h).padStart(2, '0')}h ${String(m).padStart(2, '0')}m`;
}

function getOutcome(bid: DealerBid): TabKey {
  if (bid.status === 'accepted') return 'Won';
  if (bid.status === 'frozen' || bid.auctionStatus === 'frozen') return 'Active';
  if (bid.status === 'active' && bid.auctionStatus === 'active') return 'Active';
  return 'Lost';
}

function isBidPaused(bid: DealerBid): boolean {
  return bid.status === 'frozen' || bid.auctionStatus === 'frozen';
}

function getLink(bid: DealerBid): string {
  const outcome = getOutcome(bid);
  if (outcome === 'Won' && bid.transactionId) {
    return `/dealer/transactions/${bid.transactionId}`;
  }
  return `/dealer/auctions/${bid.auctionId}`;
}

// ── Status badge (mirrors POC StatusBadge) ───────────────────────────────────

function StatusBadge({ outcome, frozen }: { outcome: TabKey; frozen?: boolean }) {
  const cfg = frozen
    ? { dot: 'bg-warning', text: 'text-warning', label: 'PAUSED' }
    : outcome === 'Active'
      ? { dot: 'bg-success', text: 'text-success', label: 'LIVE' }
      : outcome === 'Won'
        ? { dot: 'bg-primary', text: 'text-primary', label: 'WON' }
        : { dot: 'bg-neutral-4', text: 'text-neutral-4', label: 'CLOSED' };

  return (
    <span
      className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold tracking-wide ${cfg.text}`}
      style={{ backgroundColor: 'color-mix(in srgb, currentColor 10%, transparent)' }}
    >
      <span className={`w-1.5 h-1.5 rounded-full ${cfg.dot}`} />
      {cfg.label}
    </span>
  );
}

// ── Watch thumb ──────────────────────────────────────────────────────────────

function WatchThumb({ photos }: { photos: string[] }) {
  return (
    <div className="w-10 h-10 rounded bg-neutral-8 flex items-center justify-center shrink-0 overflow-hidden">
      {photos[0] ? (
        <Image
          src={photos[0]}
          alt="Watch"
          width={40}
          height={40}
          className="w-full h-full object-contain"
        />
      ) : (
        <Package size={16} className="text-neutral-5" />
      )}
    </div>
  );
}

// ── Tabs ─────────────────────────────────────────────────────────────────────

function BidTabs({
  tab,
  counts,
  onChange,
}: {
  tab: TabKey;
  counts: Record<TabKey, number>;
  onChange: (t: TabKey) => void;
}) {
  const tabs: TabKey[] = ['Active', 'Won', 'Lost'];
  return (
    <div className="flex border-b border-neutral-8">
      {tabs.map((t) => {
        const isActive = t === tab;
        return (
          <button
            key={t}
            onClick={() => onChange(t)}
            className={`relative px-5 py-3 text-sm transition-colors ${
              isActive
                ? 'text-primary font-semibold'
                : 'text-neutral-4 font-normal hover:text-neutral-2'
            }`}
          >
            <span className="flex items-center gap-2">
              {t}
              <span
                className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                  isActive
                    ? 'bg-primary/10 text-primary'
                    : 'bg-neutral-8 text-neutral-5'
                }`}
              >
                {counts[t]}
              </span>
            </span>
            {isActive && (
              <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
            )}
          </button>
        );
      })}
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

export default function DealerBidsPage() {
  const [bids, setBids] = useState<DealerBid[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [tab, setTab] = useState<TabKey>('Active');

  useEffect(() => {
    api
      .get<DealerBid[]>('/dealer/bids')
      .then(({ data }) => setBids(data))
      .catch(() => setFetchError('Failed to load bids. Please refresh.'))
      .finally(() => setLoading(false));
  }, []);

  const grouped = useMemo(() => {
    const Active: DealerBid[] = [];
    const Won: DealerBid[] = [];
    const Lost: DealerBid[] = [];
    for (const bid of bids) {
      const o = getOutcome(bid);
      if (o === 'Active') Active.push(bid);
      else if (o === 'Won') Won.push(bid);
      else Lost.push(bid);
    }
    return { Active, Won, Lost };
  }, [bids]);

  const counts: Record<TabKey, number> = {
    Active: grouped.Active.length,
    Won: grouped.Won.length,
    Lost: grouped.Lost.length,
  };

  const visible = grouped[tab];

  const emptyMessages: Record<TabKey, string> = {
    Active: 'No active bids — browse auctions to place one.',
    Won: 'No won bids yet.',
    Lost: 'No lost bids.',
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-32">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (fetchError) {
    return (
      <div className="rounded-xl border border-error/20 bg-error/5 px-6 py-5 text-sm text-error">
        {fetchError}
      </div>
    );
  }

  return (
    <div className="space-y-6">

      {/* ── Header ── */}
      <div>
        <h1 className="text-2xl font-bold text-black mb-1">My Bids</h1>
        <p className="text-sm text-neutral-4 mb-6">
          Track all your auction bids and their outcomes
        </p>

        <div className="overflow-x-auto">
          <BidTabs tab={tab} counts={counts} onChange={setTab} />
        </div>
      </div>

      {/* ── Empty ── */}
      {visible.length === 0 && (
        <div className="text-center py-12">
          <p className="text-sm text-neutral-4 mb-2">{emptyMessages[tab]}</p>
          {tab === 'Active' && (
            <Link
              href="/dealer/auctions"
              className="text-sm font-semibold text-primary hover:text-primary/80 transition-colors"
            >
              Browse auctions
            </Link>
          )}
        </div>
      )}

      {visible.length > 0 && (
        <>
          {/* ── Desktop table ── */}
          <div className="hidden md:block bg-white border border-neutral-8 overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-neutral-8 bg-neutral-9">
                  {['Name', 'Your Bid', 'Reference', 'Placed', 'Time Remaining', 'Status', 'Actions'].map((h) => (
                    <th
                      key={h}
                      className="text-left px-5 py-3 text-xs font-semibold text-neutral-4 uppercase tracking-wide"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.map((bid) => {
                  const outcome = getOutcome(bid);
                  const isFrozen = isBidPaused(bid);
                  return (
                    <tr key={bid.id} className={`border-b border-neutral-8 last:border-b-0 ${isFrozen ? 'bg-warning/5' : ''}`}>
                      {/* Name */}
                      <td className="px-5 py-4">
                        <div className="flex items-center gap-3">
                          <WatchThumb photos={bid.photos} />
                          <div>
                            <p className="text-sm font-semibold text-black">
                              {bid.brand} {bid.model}
                            </p>
                            <p className="text-xs text-neutral-4">{bid.serial || '—'}</p>
                          </div>
                        </div>
                      </td>

                      {/* Bid */}
                      <td className="px-5 py-4 text-sm font-semibold text-black">
                        {fmt(bid.amount)}
                      </td>

                      {/* Reference */}
                      <td className="px-5 py-4 text-sm text-neutral-3">
                        {bid.reference || '—'}
                      </td>

                      {/* Placed */}
                      <td className="px-5 py-4 text-sm text-neutral-3">
                        {timeAgo(bid.createdAt)}
                      </td>

                      {/* Time Remaining */}
                      <td className="px-5 py-4">
                        {outcome === 'Lost' ? (
                          <>
                            <span className="text-sm font-semibold text-error">Ended</span>
                            <span className="block text-xs text-error mt-0.5">Loss</span>
                          </>
                        ) : outcome === 'Won' ? (
                          <>
                            <span className="text-sm font-semibold text-success">Ended</span>
                            <span className="block text-xs text-success mt-0.5">Win</span>
                          </>
                        ) : (
                          <span className="text-sm text-black">
                            {getTimeRemaining(bid.endsAt)}
                          </span>
                        )}
                      </td>

                      {/* Status */}
                      <td className="px-5 py-4">
                        <StatusBadge outcome={outcome} frozen={isFrozen} />
                      </td>

                      {/* Actions */}
                      <td className="px-5 py-4">
                        <Link
                          href={getLink(bid)}
                          className="inline-flex items-center justify-center px-4 py-2 text-xs font-medium text-primary hover:bg-neutral-9 transition-colors"
                        >
                          View
                        </Link>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* ── Mobile cards ── */}
          <div className="md:hidden flex flex-col gap-3">
            {visible.map((bid) => {
              const outcome = getOutcome(bid);
              const isFrozen = bid.status === 'frozen';
              return (
                <div
                  key={bid.id}
                  className={`bg-white border rounded-lg p-4 ${isFrozen ? 'border-warning/30 bg-warning/5' : 'border-neutral-8'}`}
                >
                  <div className="flex items-center gap-3 mb-3">
                    <WatchThumb photos={bid.photos} />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-semibold text-black truncate">
                        {bid.brand} {bid.model}
                      </p>
                      <p className="text-xs text-neutral-4">{bid.serial || '—'}</p>
                    </div>
                    <StatusBadge outcome={outcome} frozen={isFrozen} />
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-sm">
                    <div>
                      <span className="text-neutral-5 text-xs">Your Bid</span>
                      <div className="font-semibold text-black">{fmt(bid.amount)}</div>
                    </div>
                    <div>
                      <span className="text-neutral-5 text-xs">Reference</span>
                      <div className="text-neutral-3">{bid.reference || '—'}</div>
                    </div>
                    <div>
                      <span className="text-neutral-5 text-xs">Placed</span>
                      <div className="text-neutral-3">{timeAgo(bid.createdAt)}</div>
                    </div>
                    <div>
                      <span className="text-neutral-5 text-xs">Time Remaining</span>
                      <div>
                        {outcome === 'Lost' ? (
                          <span className="text-sm font-semibold text-error">Ended — Loss</span>
                        ) : outcome === 'Won' ? (
                          <span className="text-sm font-semibold text-success">Ended — Win</span>
                        ) : (
                          <span className="text-sm text-black">{getTimeRemaining(bid.endsAt)}</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-neutral-8">
                    <Link
                      href={getLink(bid)}
                      className="text-xs font-medium text-primary hover:text-primary/80 transition-colors"
                    >
                      View
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>

          {/* ── Footer ── */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-neutral-4">
              Showing {visible.length} of {bids.length} bid{bids.length !== 1 ? 's' : ''}
            </p>
          </div>
        </>
      )}

    </div>
  );
}
