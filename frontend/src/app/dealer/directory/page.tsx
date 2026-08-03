'use client';

import { useEffect, useMemo, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Search, Store, MapPin, ArrowRight } from 'lucide-react';
import api from '@/lib/api';
import type { DirectoryDealer } from '@/lib/directory';

// Leaflet touches `window`, so the map is client-only. `ssr: false` is valid
// here because this page is a Client Component.
const DealerDirectoryMap = dynamic(
  () => import('@/components/dealer/DealerDirectoryMap'),
  {
    ssr: false,
    loading: () => (
      <div className="flex items-center justify-center h-full">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    ),
  },
);

function DealerCard({ dealer }: { dealer: DirectoryDealer }) {
  return (
    <Link
      href={`/dealer/directory/${dealer.dealerId}`}
      className="group bg-white border border-neutral-8 rounded-xl p-4 flex items-center gap-3 hover:border-primary/40 hover:shadow-sm transition-all"
    >
      <div className="w-11 h-11 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
        <Store className="w-5 h-5 text-primary" />
      </div>
      <div className="min-w-0">
        <h3 className="text-sm font-bold text-black truncate">
          {dealer.dealerName}
        </h3>
        {dealer.dealerLocation && (
          <p className="text-xs text-neutral-5 flex items-center gap-1 truncate">
            <MapPin size={11} className="shrink-0" /> {dealer.dealerLocation}
          </p>
        )}
      </div>
      <ArrowRight
        size={16}
        className="ml-auto shrink-0 text-neutral-5 group-hover:text-primary transition-colors"
      />
    </Link>
  );
}

export default function DealerDirectoryPage() {
  const [dealers, setDealers] = useState<DirectoryDealer[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    api
      .get<DirectoryDealer[]>('/dealer/directory')
      .then(({ data }) => {
        if (!active) return;
        setDealers(data);
        setFetchError('');
      })
      .catch(
        () =>
          active && setFetchError('Failed to load the directory. Please refresh.'),
      )
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, []);

  // The viewer's own pin is shown on the map but kept out of the reachable
  // results (you don't "reach" yourself).
  const self = useMemo(() => dealers.find((d) => d.isSelf) ?? null, [dealers]);
  const others = useMemo(() => dealers.filter((d) => !d.isSelf), [dealers]);

  // Search by city/area (or dealer name). Deterministic client-side filter over
  // the reachable dealers — feeds both the list and the map.
  const filteredOthers = useMemo(() => {
    if (!search.trim()) return others;
    const s = search.toLowerCase();
    return others.filter((d) =>
      `${d.dealerName} ${d.dealerLocation ?? ''}`.toLowerCase().includes(s),
    );
  }, [others, search]);

  // Map always includes the self pin, regardless of the search filter.
  const mapDealers = useMemo(
    () => (self ? [...filteredOthers, self] : filteredOthers),
    [filteredOthers, self],
  );

  return (
    <div className="space-y-6">
      {/* header */}
      <div>
        <h1 className="text-2xl font-bold text-black">Dealer Directory</h1>
        <p className="text-sm text-neutral-4 mt-1">
          Discover and reach dealers across the UK.
        </p>
      </div>

      {/* search */}
      <div className="relative">
        <Search
          size={15}
          className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-5"
        />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search by city or dealer…"
          className="w-full bg-white border border-neutral-7 rounded-lg pl-9 pr-4 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:border-primary"
        />
      </div>

      {fetchError && (
        <div className="rounded-xl border border-error/20 bg-error/5 px-6 py-4 text-sm text-error">
          {fetchError}
        </div>
      )}

      {!fetchError && (
        <>
          {/* map — shows the UK-wide view while loading, pins in on data */}
          {/* relative z-0 confines Leaflet's panes (tiles 400, markers 600,
              controls 1000) to their own stacking context — without it they
              paint over the nav search results panel. */}
          <div className="relative z-0 h-[60vh] min-h-105 w-full overflow-hidden rounded-xl border border-neutral-8">
            <DealerDirectoryMap dealers={mapDealers} className="h-full w-full" />
          </div>

          {/* list — reachable dealers only (excludes the viewer's own pin) */}
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
            </div>
          ) : filteredOthers.length === 0 ? (
            <div className="text-center py-16">
              <div className="w-14 h-14 rounded-full bg-neutral-8 flex items-center justify-center mx-auto mb-4">
                <MapPin className="w-7 h-7 text-neutral-5" />
              </div>
              <p className="text-base font-semibold text-black mb-1">
                {others.length === 0
                  ? 'No dealers listed yet'
                  : 'No dealers in that area'}
              </p>
              <p className="text-sm text-neutral-4">
                {others.length === 0
                  ? 'Check back soon as more dealers join.'
                  : 'Try a different city or search term.'}
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wider text-neutral-5">
                {filteredOthers.length}{' '}
                {filteredOthers.length === 1 ? 'dealer' : 'dealers'}
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {filteredOthers.map((dealer) => (
                  <DealerCard key={dealer.dealerId} dealer={dealer} />
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
