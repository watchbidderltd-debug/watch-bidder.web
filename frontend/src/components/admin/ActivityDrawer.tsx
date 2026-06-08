"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertTriangle,
  ArrowLeftRight,
  Gavel,
  LogIn,
  Tag,
  Trophy,
  X,
} from 'lucide-react';
import api from '@/lib/api';

type LinkKind = 'auction' | 'transaction' | 'dispute' | 'bid';

interface ActivityEntry {
  type:
    | 'sign_in'
    | 'listing_created'
    | 'bid_received'
    | 'bid_placed'
    | 'auction_won'
    | 'transaction'
    | 'dispute';
  timestamp: string;
  summary: string;
  link?: { kind: LinkKind; id: string };
}

const LINK_ROUTES: Record<LinkKind, string> = {
  auction: '/admin/auctions',
  transaction: '/admin/transactions',
  dispute: '/admin/disputes',
  bid: '/admin/bids',
};

function iconFor(type: ActivityEntry['type']) {
  switch (type) {
    case 'sign_in':
      return <LogIn size={15} />;
    case 'listing_created':
      return <Tag size={15} />;
    case 'bid_received':
    case 'bid_placed':
      return <Gavel size={15} />;
    case 'auction_won':
      return <Trophy size={15} />;
    case 'transaction':
      return <ArrowLeftRight size={15} />;
    case 'dispute':
      return <AlertTriangle size={15} />;
  }
}

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function ActivityDrawer({
  open,
  onClose,
  endpoint,
  title,
}: {
  open: boolean;
  onClose: () => void;
  endpoint: string;
  title: string;
}) {
  const [entries, setEntries] = useState<ActivityEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    let active = true;
    const load = async () => {
      setLoading(true);
      setError('');
      try {
        const { data } = await api.get<ActivityEntry[]>(endpoint);
        if (active) setEntries(data);
      } catch {
        if (active) setError('Failed to load activity.');
      } finally {
        if (active) setLoading(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [open, endpoint]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div className="absolute inset-0 bg-black/40" onClick={onClose} />

      {/* Panel */}
      <div className="relative h-full w-full max-w-md bg-white shadow-xl flex flex-col">
        <div className="flex items-center justify-between border-b border-neutral-8 px-5 py-4">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-neutral-5">
            {title}
          </h2>
          <button
            onClick={onClose}
            className="text-neutral-4 hover:text-black transition-colors"
            aria-label="Close"
          >
            <X size={20} />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">
          {loading && <p className="text-sm text-neutral-5">Loading…</p>}

          {!loading && error && (
            <p className="rounded-lg border border-error/20 bg-error/5 px-3 py-2 text-sm text-error">
              {error}
            </p>
          )}

          {!loading && !error && entries.length === 0 && (
            <p className="text-sm text-neutral-5">No activity yet.</p>
          )}

          {!loading && !error && entries.length > 0 && (
            <ol className="space-y-1">
              {entries.map((entry, i) => {
                const inner = (
                  <div className="flex items-start gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-neutral-9">
                    <span className="mt-0.5 shrink-0 text-primary">
                      {iconFor(entry.type)}
                    </span>
                    <div className="min-w-0">
                      <p className="text-[13px] text-black break-words">
                        {entry.summary}
                      </p>
                      <p className="mt-0.5 text-[11px] text-neutral-5">
                        {formatDate(entry.timestamp)}
                      </p>
                    </div>
                  </div>
                );

                return (
                  <li key={i} className="border-b border-neutral-9 last:border-0">
                    {entry.link ? (
                      <Link
                        href={`${LINK_ROUTES[entry.link.kind]}/${entry.link.id}`}
                        onClick={onClose}
                        className="block"
                      >
                        {inner}
                      </Link>
                    ) : (
                      inner
                    )}
                  </li>
                );
              })}
            </ol>
          )}

          {!loading && !error && entries.length > 0 && (
            <p className="mt-4 border-t border-neutral-9 pt-3 text-[11px] leading-relaxed text-neutral-5">
              Sign-in entries reflect current and recent sessions only. Sessions
              that have expired or been signed out are not retained, so older
              sign-ins may not appear.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
