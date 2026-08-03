'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { Search, Gavel, Package, Store, X } from 'lucide-react';
import api from '@/lib/api';
import type { DealerReliability } from '@/lib/directory';
import DealerReliabilityBadge from './DealerReliabilityBadge';

// ── Types (mirror backend dealer/search response) ──────────────────────────────

interface AuctionHit {
  id: string;
  brand: string;
  model: string;
  reference: string;
  condition: string;
  endsAt: string;
  photos: string[];
}

interface InventoryHit {
  id: string;
  brand: string;
  model: string;
  reference: string;
  condition: string;
  askingPrice: number | null;
  photos: string[];
  dealerName: string;
}

interface DealerHit {
  dealerId: string;
  dealerName: string;
  dealerLocation: string | null;
  reliability: DealerReliability;
}

interface SearchResults {
  auctions: AuctionHit[];
  inventory: InventoryHit[];
  dealers: DealerHit[];
}

const EMPTY: SearchResults = { auctions: [], inventory: [], dealers: [] };
const MIN_CHARS = 2;

const fmt = (n: number) =>
  new Intl.NumberFormat('en-GB', {
    style: 'currency',
    currency: 'GBP',
    minimumFractionDigits: 0,
  }).format(n);

// ── Result rows ────────────────────────────────────────────────────────────────

function Thumb({ photo, alt }: { photo?: string; alt: string }) {
  return (
    <div className="w-10 h-10 rounded-md bg-neutral-8 shrink-0 overflow-hidden flex items-center justify-center">
      {photo ? (
        <Image
          src={photo}
          alt={alt}
          width={40}
          height={40}
          className="w-full h-full object-contain"
        />
      ) : (
        <Package className="w-4 h-4 text-neutral-6" />
      )}
    </div>
  );
}

// ── Component ───────────────────────────────────────────────────────────────────

// `inputRef` lets a parent focus the field — DealerNav uses it when the
// collapsed search icon expands.
export default function DealerSearchBar({
  inputRef,
}: {
  inputRef?: React.RefObject<HTMLInputElement | null>;
} = {}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SearchResults>(EMPTY);
  // The query the current `results` belong to. Loading is derived from this so
  // the spinner covers both the debounce gap and the request, with no flash of
  // stale results — no synchronous setState in the effect body.
  const [resultsQuery, setResultsQuery] = useState('');
  // Distinguishes a failed request from a genuine zero-result search — without
  // it a 500 renders as "No matches", which reads as a real answer.
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const trimmed = query.trim();
  const loading = trimmed.length >= MIN_CHARS && resultsQuery !== trimmed;

  // Debounced fetch. Only fires at/above MIN_CHARS; a stale-guard drops responses
  // for a query the user has already typed past.
  useEffect(() => {
    if (trimmed.length < MIN_CHARS) return;

    let cancelled = false;
    const t = setTimeout(() => {
      api
        .get<SearchResults>('/dealer/search', { params: { q: trimmed } })
        .then((res) => {
          if (!cancelled) {
            setResults(res.data);
            setResultsQuery(trimmed);
            setError(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResults(EMPTY);
            setResultsQuery(trimmed);
            setError(true);
          }
        });
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [trimmed]);

  // Close the dropdown on outside click.
  useEffect(() => {
    function onClick(e: MouseEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onClick);
    return () => document.removeEventListener('mousedown', onClick);
  }, []);

  const close = () => setOpen(false);
  const watchCount = results.auctions.length + results.inventory.length;
  const hasResults = watchCount > 0 || results.dealers.length > 0;
  const showPanel = open && trimmed.length >= MIN_CHARS;

  return (
    <div ref={containerRef} className="relative w-full">
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-5 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder="Search watches, references or dealers…"
          // text-base below md: iOS Safari auto-zooms on focus under 16px and
          // never zooms back out, which would shunt the nav off-screen.
          className="w-full h-11 pl-10 pr-10 rounded-lg border border-neutral-8 bg-white text-base md:text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:border-primary/50 focus:ring-2 focus:ring-primary/10 transition-colors"
        />
        {query && (
          <button
            type="button"
            // resultsQuery must reset too, or retyping the same term shows
            // "No matches" instead of the spinner while the refetch runs.
            onClick={() => {
              setQuery('');
              setResults(EMPTY);
              setResultsQuery('');
              setError(false);
            }}
            aria-label="Clear search"
            className="absolute right-3 top-1/2 -translate-y-1/2 text-neutral-5 hover:text-black transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {showPanel && (
        <div className="absolute z-50 mt-2 w-full bg-white border border-neutral-8 rounded-xl shadow-lg overflow-hidden max-h-[70vh] overflow-y-auto">
          {loading ? (
            <div className="flex items-center justify-center gap-2 px-4 py-8 text-sm text-neutral-4">
              <span className="w-4 h-4 border-2 border-primary border-t-transparent rounded-full animate-spin" />
              Searching…
            </div>
          ) : error ? (
            <div className="px-4 py-8 text-center">
              <p className="text-sm font-medium text-error">
                Search is unavailable right now.
              </p>
              <p className="text-xs text-neutral-5 mt-1">
                Check your connection and try again.
              </p>
            </div>
          ) : !hasResults ? (
            <div className="px-4 py-8 text-center">
              <Search className="w-6 h-6 text-neutral-6 mx-auto mb-2" />
              <p className="text-sm font-medium text-neutral-4">
                No matches for “{trimmed}”
              </p>
              <p className="text-xs text-neutral-5 mt-1">
                Try a brand, model or reference — or a dealer name.
              </p>
            </div>
          ) : (
            <div className="py-2">
              {/* Watches — auctions + inventory */}
              {watchCount > 0 && (
                <div>
                  <p className="px-4 pt-2 pb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-5">
                    Watches
                  </p>
                  {results.auctions.map((a) => (
                    <Link
                      key={`a-${a.id}`}
                      href={`/dealer/auctions/${a.id}`}
                      onClick={close}
                      className="flex items-center gap-3 px-4 py-2 hover:bg-neutral-9 transition-colors"
                    >
                      <Thumb photo={a.photos[0]} alt={`${a.brand} ${a.model}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-black truncate">
                          {a.brand} {a.model}
                          {a.reference && (
                            <span className="font-normal text-neutral-4">
                              {' '}
                              · {a.reference}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-neutral-5 flex items-center gap-1">
                          <Gavel className="w-3 h-3" /> Live auction
                        </p>
                      </div>
                    </Link>
                  ))}
                  {results.inventory.map((i) => (
                    <Link
                      key={`i-${i.id}`}
                      href={`/dealer/inventory/${i.id}`}
                      onClick={close}
                      className="flex items-center gap-3 px-4 py-2 hover:bg-neutral-9 transition-colors"
                    >
                      <Thumb photo={i.photos[0]} alt={`${i.brand} ${i.model}`} />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-black truncate">
                          {i.brand} {i.model}
                          {i.reference && (
                            <span className="font-normal text-neutral-4">
                              {' '}
                              · {i.reference}
                            </span>
                          )}
                        </p>
                        <p className="text-xs text-neutral-5 flex items-center gap-1 truncate">
                          <Package className="w-3 h-3 shrink-0" /> Inventory ·{' '}
                          {i.dealerName}
                        </p>
                      </div>
                      {i.askingPrice != null && (
                        <span className="text-xs font-bold text-black shrink-0">
                          {fmt(i.askingPrice)}
                        </span>
                      )}
                    </Link>
                  ))}
                </div>
              )}

              {/* Dealers / Companies */}
              {results.dealers.length > 0 && (
                <div>
                  <p className="px-4 pt-3 pb-1 text-[11px] font-semibold uppercase tracking-wide text-neutral-5">
                    Dealers &amp; Companies
                  </p>
                  {results.dealers.map((d) => (
                    <Link
                      key={`d-${d.dealerId}`}
                      href={`/dealer/directory/${d.dealerId}`}
                      onClick={close}
                      className="flex items-center gap-3 px-4 py-2 hover:bg-neutral-9 transition-colors"
                    >
                      <div className="w-10 h-10 rounded-md bg-primary/10 shrink-0 flex items-center justify-center">
                        <Store className="w-4 h-4 text-primary" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-black truncate">
                          {d.dealerName}
                        </p>
                        {d.dealerLocation && (
                          <p className="text-xs text-neutral-5 truncate">
                            {d.dealerLocation}
                          </p>
                        )}
                      </div>
                      <div className="shrink-0">
                        <DealerReliabilityBadge
                          reliability={d.reliability}
                          size="sm"
                        />
                      </div>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
