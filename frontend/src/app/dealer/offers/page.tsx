'use client';

import { Suspense, useCallback, useEffect, useState } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { Package, Handshake, Tag } from 'lucide-react';
import api from '@/lib/api';
import { fmtGbp } from '@/lib/inventory';
import {
  OFFER_STATUS_META,
  apiErrorMessage,
  type ReceivedOffer,
  type SentOffer,
} from '@/lib/offers';

type Tab = 'sent' | 'received';

function StatusBadge({ status }: { status: SentOffer['status'] }) {
  const meta = OFFER_STATUS_META[status];
  return (
    <span
      className={`shrink-0 text-xs font-semibold px-2.5 py-1 rounded-full ${meta.badge}`}
    >
      {meta.label}
    </span>
  );
}

function Thumb({ photos, alt }: { photos: string[]; alt: string }) {
  return (
    <div className="w-16 h-16 rounded-lg bg-neutral-8 overflow-hidden flex items-center justify-center shrink-0">
      {photos[0] ? (
        <Image
          src={photos[0]}
          alt={alt}
          width={64}
          height={64}
          className="w-full h-full object-cover"
        />
      ) : (
        <Package className="w-6 h-6 text-neutral-6" />
      )}
    </div>
  );
}

function OffersInner() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const initialTab: Tab =
    searchParams.get('tab') === 'received' ? 'received' : 'sent';
  const [tab, setTab] = useState<Tab>(initialTab);
  const [sent, setSent] = useState<SentOffer[]>([]);
  const [received, setReceived] = useState<ReceivedOffer[]>([]);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [s, r] = await Promise.all([
        api.get<SentOffer[]>('/dealer/offers/sent'),
        api.get<ReceivedOffer[]>('/dealer/offers/received'),
      ]);
      setSent(s.data);
      setReceived(r.data);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const act = async (
    id: string,
    path: string,
    onDone?: (res: { dealId?: string }) => void,
  ) => {
    setBusyId(id);
    setError(null);
    try {
      const { data } = await api.post(`/dealer/offers/${id}/${path}`);
      if (onDone) onDone(data ?? {});
      else await load();
    } catch (e) {
      setError(apiErrorMessage(e, 'Something went wrong. Please try again.'));
      setBusyId(null);
    }
  };

  const switchTab = (t: Tab) => {
    setTab(t);
    router.replace(`/dealer/offers?tab=${t}`);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-black">Offers</h1>
          <p className="text-sm text-neutral-4 mt-0.5">
            Direct offers on dealer inventory.
          </p>
        </div>
        <Link
          href="/dealer/deals"
          className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:text-primary/80"
        >
          <Handshake size={16} /> View deals
        </Link>
      </div>

      <div className="flex gap-1 border-b border-neutral-8">
        {(['sent', 'received'] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => switchTab(t)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 -mb-px transition-colors ${
              tab === t
                ? 'border-primary text-black'
                : 'border-transparent text-neutral-4 hover:text-black'
            }`}
          >
            {t === 'sent' ? 'Sent' : 'Received'}
          </button>
        ))}
      </div>

      {error && (
        <div className="bg-error/10 border border-error/20 rounded-lg p-3">
          <p className="text-sm text-error">{error}</p>
        </div>
      )}

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : tab === 'sent' ? (
        sent.length === 0 ? (
          <EmptyState label="You haven't made any offers yet." />
        ) : (
          <div className="space-y-3">
            {sent.map((o) => (
              <div
                key={o.id}
                className="flex items-center gap-4 bg-white border border-neutral-8 rounded-xl p-4"
              >
                <Thumb photos={o.photos} alt={`${o.brand} ${o.model}`} />
                <div className="min-w-0 flex-1">
                  <Link
                    href={`/dealer/inventory/${o.itemId}`}
                    className="text-sm font-bold text-black hover:text-primary truncate block"
                  >
                    {o.brand} {o.model}
                  </Link>
                  <p className="text-xs text-neutral-4 mt-0.5">
                    To {o.ownerName} · {fmtGbp(o.amount)}
                  </p>
                  {o.message && (
                    <p className="text-xs text-neutral-5 mt-1 line-clamp-1">
                      “{o.message}”
                    </p>
                  )}
                </div>
                <div className="flex flex-col items-end gap-2 shrink-0">
                  <StatusBadge status={o.status} />
                  {o.status === 'pending' && (
                    <button
                      disabled={busyId === o.id}
                      onClick={() => act(o.id, 'withdraw')}
                      className="text-xs font-semibold text-neutral-4 hover:text-error disabled:opacity-40"
                    >
                      Withdraw
                    </button>
                  )}
                  {o.status === 'accepted' && (
                    <Link
                      href="/dealer/deals"
                      className="text-xs font-semibold text-primary hover:text-primary/80"
                    >
                      View deal
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : received.length === 0 ? (
        <EmptyState label="No offers on your inventory yet." />
      ) : (
        <div className="space-y-3">
          {received.map((o) => (
            <div
              key={o.id}
              className="flex items-center gap-4 bg-white border border-neutral-8 rounded-xl p-4"
            >
              <Thumb photos={o.photos} alt={`${o.brand} ${o.model}`} />
              <div className="min-w-0 flex-1">
                <Link
                  href={`/dealer/inventory/${o.itemId}`}
                  className="text-sm font-bold text-black hover:text-primary truncate block"
                >
                  {o.brand} {o.model}
                </Link>
                <p className="text-xs text-neutral-4 mt-0.5">
                  From {o.senderName} ·{' '}
                  <span className="font-semibold text-black">
                    {fmtGbp(o.amount)}
                  </span>
                </p>
                {o.message && (
                  <p className="text-xs text-neutral-5 mt-1 line-clamp-2">
                    “{o.message}”
                  </p>
                )}
              </div>
              <div className="flex flex-col items-end gap-2 shrink-0">
                <StatusBadge status={o.status} />
                {o.status === 'pending' && (
                  <div className="flex gap-2">
                    <button
                      disabled={busyId === o.id}
                      onClick={() => act(o.id, 'decline')}
                      className="text-xs font-semibold text-neutral-4 hover:text-error disabled:opacity-40 px-2 py-1"
                    >
                      Decline
                    </button>
                    <button
                      disabled={busyId === o.id}
                      onClick={() =>
                        act(o.id, 'accept', (res) =>
                          router.push(
                            res.dealId
                              ? `/dealer/deals/${res.dealId}`
                              : '/dealer/deals',
                          ),
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-white bg-primary px-3 py-1.5 rounded-lg hover:bg-primary/90 disabled:opacity-40"
                    >
                      <Tag size={12} /> Accept
                    </button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function EmptyState({ label }: { label: string }) {
  return (
    <div className="text-center py-20">
      <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
        <Tag className="w-7 h-7 text-neutral-5" />
      </div>
      <p className="text-sm font-semibold text-neutral-4">{label}</p>
    </div>
  );
}

export default function OffersPage() {
  return (
    <Suspense fallback={null}>
      <OffersInner />
    </Suspense>
  );
}
