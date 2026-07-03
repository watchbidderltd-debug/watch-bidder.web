'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Package, Handshake, ArrowLeft } from 'lucide-react';
import api from '@/lib/api';
import { fmtGbp } from '@/lib/inventory';
import { DEAL_STATUS_META, type DealListItem } from '@/lib/offers';

export default function DealsPage() {
  const [deals, setDeals] = useState<DealListItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get<DealListItem[]>('/dealer/deals')
      .then(({ data }) => setDeals(data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <Link
        href="/dealer/offers"
        className="flex items-center gap-1.5 text-sm font-semibold text-neutral-4 hover:text-black transition-colors w-fit"
      >
        <ArrowLeft size={16} /> Offers
      </Link>

      <div>
        <h1 className="text-2xl font-bold text-black">Deals</h1>
        <p className="text-sm text-neutral-4 mt-0.5">
          Agreed deals from accepted offers. Completion happens off-platform.
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20">
          <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
        </div>
      ) : deals.length === 0 ? (
        <div className="text-center py-20">
          <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
            <Handshake className="w-7 h-7 text-neutral-5" />
          </div>
          <p className="text-sm font-semibold text-neutral-4">No deals yet.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {deals.map((d) => {
            const meta = DEAL_STATUS_META[d.status];
            return (
              <Link
                key={d.id}
                href={`/dealer/deals/${d.id}`}
                className="flex items-center gap-4 bg-white border border-neutral-8 rounded-xl p-4 hover:border-primary/40 transition-colors"
              >
                <div className="w-16 h-16 rounded-lg bg-neutral-8 overflow-hidden flex items-center justify-center shrink-0">
                  {d.photos?.[0] ? (
                    <Image
                      src={d.photos[0]}
                      alt={`${d.brand} ${d.model}`}
                      width={64}
                      height={64}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <Package className="w-6 h-6 text-neutral-6" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-black truncate">
                    {d.brand} {d.model}
                  </p>
                  <p className="text-xs text-neutral-4 mt-0.5">
                    {d.role === 'owner' ? 'Sold to' : 'Bought from'}{' '}
                    {d.counterpartyName} ·{' '}
                    <span className="font-semibold text-black">
                      {fmtGbp(d.agreedPrice)}
                    </span>
                  </p>
                </div>
                <div className="shrink-0 flex flex-col items-end gap-1.5">
                  <span
                    className={`text-xs font-semibold px-2.5 py-1 rounded-full ${meta.badge}`}
                  >
                    {meta.label}
                  </span>
                  {!d.reviewed && (
                    <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-warning/10 text-warning">
                      Not reviewed
                    </span>
                  )}
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
