"use client";

import { Suspense, useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';
import CopyableId from '@/components/admin/CopyableId';

interface BidRow {
  id: string;
  auctionId: string;
  amount: number;
  status: string;
  createdAt: string;
  dealerId: string;
  dealerName: string;
  dealerBusinessName: string | null;
  brand: string;
  model: string;
  reference: string;
  auctionStatus: string;
  outcome: string;
}

interface PaginatedResponse {
  items: BidRow[];
  total: number;
  page: number;
  limit: number;
}

interface Filters {
  dealer: string;
  auctionId: string;
  brand: string;
  outcome: string;
  amountMin: string;
  amountMax: string;
  dateFrom: string;
  dateTo: string;
}

const EMPTY_FILTERS: Filters = {
  dealer: '',
  auctionId: '',
  brand: '',
  outcome: '',
  amountMin: '',
  amountMax: '',
  dateFrom: '',
  dateTo: '',
};

const OUTCOMES = [
  { label: 'All outcomes', value: '' },
  { label: 'Active', value: 'active' },
  { label: 'Won', value: 'won' },
  { label: 'Lost', value: 'lost' },
  { label: 'Withdrawn', value: 'withdrawn' },
  { label: 'Frozen', value: 'frozen' },
];

const PAGE_SIZES = [20, 50, 100];

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

// useSearchParams must run inside a Suspense boundary in the App Router.
export default function AdminBidsPage() {
  return (
    <Suspense>
      <BidsList />
    </Suspense>
  );
}

function BidsList() {
  const router = useRouter();
  const searchParams = useSearchParams();

  // URL is the source of truth — seed state from it so back/refresh/share keep filters.
  const [filters, setFilters] = useState<Filters>(() => ({
    dealer: searchParams.get('dealer') ?? '',
    auctionId: searchParams.get('auctionId') ?? '',
    brand: searchParams.get('brand') ?? '',
    outcome: searchParams.get('outcome') ?? '',
    amountMin: searchParams.get('amountMin') ?? '',
    amountMax: searchParams.get('amountMax') ?? '',
    dateFrom: searchParams.get('dateFrom') ?? '',
    dateTo: searchParams.get('dateTo') ?? '',
  }));
  const [data, setData] = useState<PaginatedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(
    () => Math.max(1, parseInt(searchParams.get('page') ?? '1', 10) || 1),
  );
  const [limit, setLimit] = useState(() => {
    const l = parseInt(searchParams.get('limit') ?? '20', 10);
    return [20, 50, 100].includes(l) ? l : 20;
  });

  const fetchBids = useCallback(
    async (p: number, l: number, f: Filters) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({ page: String(p), limit: String(l) });
        (Object.keys(f) as (keyof Filters)[]).forEach((k) => {
          if (f[k]) params.set(k, f[k]);
        });
        const { data: res } = await api.get<PaginatedResponse>(
          `/admin/bids?${params.toString()}`,
        );
        setData(res);
      } catch {
        // Request failed — show the empty state rather than throwing.
        setData({ items: [], total: 0, page: p, limit: l });
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Debounce so text filters don't fire a request (or URL write) per keystroke.
  // Same tick mirrors state to the URL and fetches, keeping the two in sync.
  useEffect(() => {
    const t = setTimeout(() => {
      const params = new URLSearchParams();
      if (page > 1) params.set('page', String(page));
      if (limit !== 20) params.set('limit', String(limit));
      (Object.keys(filters) as (keyof Filters)[]).forEach((k) => {
        if (filters[k]) params.set(k, filters[k]);
      });
      const qs = params.toString();
      router.replace(qs ? `/admin/bids?${qs}` : '/admin/bids', { scroll: false });
      void fetchBids(page, limit, filters);
    }, 300);
    return () => clearTimeout(t);
  }, [router, fetchBids, page, limit, filters]);

  const setFilter = (key: keyof Filters, value: string) => {
    setFilters((prev) => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const handleLimitChange = (l: number) => {
    setLimit(l);
    setPage(1);
  };

  const hasActiveFilters = Object.values(filters).some((v) => v !== '');
  const totalPages = data ? Math.ceil(data.total / limit) : 1;

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-black">Bid Oversight</h1>
          {data && (
            <p className="mt-1 text-sm text-neutral-4">
              {data.total.toLocaleString()} bid{data.total === 1 ? '' : 's'}
            </p>
          )}
        </div>
        <div className="flex items-center gap-1 text-[13px] text-neutral-4">
          <span>Per page:</span>
          {PAGE_SIZES.map((s) => (
            <button
              key={s}
              onClick={() => handleLimitChange(s)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-colors ${
                limit === s
                  ? 'bg-primary text-white'
                  : 'hover:bg-neutral-8 text-neutral-4'
              }`}
            >
              {s}
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="mb-5 rounded-xl border border-neutral-8 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterInput
            label="Dealer"
            placeholder="Name, business or email"
            value={filters.dealer}
            onChange={(v) => setFilter('dealer', v)}
          />
          <FilterInput
            label="Auction ID"
            placeholder="Auction id…"
            value={filters.auctionId}
            onChange={(v) => setFilter('auctionId', v)}
          />
          <FilterInput
            label="Watch brand"
            placeholder="e.g. Rolex"
            value={filters.brand}
            onChange={(v) => setFilter('brand', v)}
          />
          <div>
            <label className="block text-[11px] font-medium uppercase tracking-wider text-neutral-5 mb-1">
              Outcome
            </label>
            <select
              value={filters.outcome}
              onChange={(e) => setFilter('outcome', e.target.value)}
              className="w-full rounded-lg border border-neutral-7 px-3 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-primary/30"
            >
              {OUTCOMES.map((o) => (
                <option key={o.value} value={o.value}>{o.label}</option>
              ))}
            </select>
          </div>
          <FilterInput
            label="Min amount (£)"
            placeholder="0"
            type="number"
            value={filters.amountMin}
            onChange={(v) => setFilter('amountMin', v)}
          />
          <FilterInput
            label="Max amount (£)"
            placeholder="Any"
            type="number"
            value={filters.amountMax}
            onChange={(v) => setFilter('amountMax', v)}
          />
          <FilterInput
            label="Placed from"
            type="date"
            value={filters.dateFrom}
            onChange={(v) => setFilter('dateFrom', v)}
          />
          <FilterInput
            label="Placed to"
            type="date"
            value={filters.dateTo}
            onChange={(v) => setFilter('dateTo', v)}
          />
        </div>
        {hasActiveFilters && (
          <button
            onClick={() => { setFilters(EMPTY_FILTERS); setPage(1); }}
            className="mt-3 inline-flex items-center gap-1 text-[13px] font-medium text-neutral-4 hover:text-black transition-colors"
          >
            <X size={14} /> Clear filters
          </button>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white border border-neutral-8 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-neutral-8">
              {['Dealer', 'Watch', 'Auction', 'Amount', 'Placed', 'Outcome', ''].map((h) => (
                <th
                  key={h}
                  className="px-4 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-neutral-5">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && (!data || data.items.length === 0) && (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-neutral-5">
                  No bids found.
                </td>
              </tr>
            )}
            {!loading && data?.items.map((bid) => (
              <tr
                key={bid.id}
                className="border-b border-neutral-8 last:border-0 hover:bg-neutral-9 transition-colors"
              >
                <td className="px-4 py-3.5">
                  <p className="text-[13px] font-semibold text-black">
                    {bid.dealerBusinessName || bid.dealerName}
                  </p>
                  {bid.dealerBusinessName && (
                    <p className="text-[11px] text-neutral-4">{bid.dealerName}</p>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <p className="text-[13px] font-semibold text-black">
                    {bid.brand} {bid.model}
                  </p>
                  {bid.reference && (
                    <p className="text-[11px] text-neutral-4">Ref {bid.reference}</p>
                  )}
                </td>
                <td className="px-4 py-3.5">
                  <CopyableId id={bid.auctionId} />
                </td>
                <td className="px-4 py-3.5 text-[13px] font-medium text-black">
                  £{bid.amount.toLocaleString()}
                </td>
                <td className="px-4 py-3.5 text-[13px] text-neutral-4">
                  {formatDate(bid.createdAt)}
                </td>
                <td className="px-4 py-3.5">
                  <StatusBadge status={bid.outcome} />
                </td>
                <td className="px-4 py-3.5">
                  <Link
                    href={`/admin/bids/${bid.id}`}
                    className="text-[13px] font-medium text-primary hover:underline"
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        <div className="flex items-center justify-between px-5 py-3 border-t border-neutral-8">
          <span className="text-[13px] text-neutral-5">
            {data
              ? `Showing ${data.total === 0 ? 0 : (page - 1) * limit + 1}–${Math.min(page * limit, data.total)} of ${data.total.toLocaleString()}`
              : 'Loading…'}
          </span>
          <div className="flex items-center gap-1">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-1.5 hover:bg-neutral-9 rounded transition-colors disabled:opacity-40"
            >
              <ChevronLeft size={16} className="text-neutral-4" />
            </button>
            <span className="w-8 h-8 flex items-center justify-center text-[13px] font-semibold text-white bg-primary rounded">
              {page}
            </span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 hover:bg-neutral-9 rounded transition-colors disabled:opacity-40"
            >
              <ChevronRight size={16} className="text-neutral-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile */}
      <div className="md:hidden flex flex-col gap-3">
        {loading && <p className="text-sm text-neutral-5 text-center py-4">Loading…</p>}
        {!loading && (!data || data.items.length === 0) && (
          <p className="text-sm text-neutral-5 text-center py-4">No bids found.</p>
        )}
        {!loading && data?.items.map((bid) => (
          <Link
            key={bid.id}
            href={`/admin/bids/${bid.id}`}
            className="bg-white border border-neutral-8 rounded-lg p-4 block hover:bg-neutral-9 transition-colors"
          >
            <div className="flex items-start justify-between mb-2 gap-2">
              <p className="text-[13px] font-semibold text-black">
                {bid.brand} {bid.model}
              </p>
              <StatusBadge status={bid.outcome} />
            </div>
            <div className="grid grid-cols-2 gap-2 text-[13px]">
              <div>
                <span className="text-xs text-neutral-5">Dealer</span>
                <div className="text-black">{bid.dealerBusinessName || bid.dealerName}</div>
              </div>
              <div>
                <span className="text-xs text-neutral-5">Amount</span>
                <div className="font-medium text-black">£{bid.amount.toLocaleString()}</div>
              </div>
            </div>
          </Link>
        ))}
        {data && totalPages > 1 && (
          <div className="flex items-center justify-center gap-3 pt-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-1.5 hover:bg-neutral-8 rounded disabled:opacity-40"
            >
              <ChevronLeft size={16} className="text-neutral-4" />
            </button>
            <span className="text-sm text-neutral-4">{page} / {totalPages}</span>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-1.5 hover:bg-neutral-8 rounded disabled:opacity-40"
            >
              <ChevronRight size={16} className="text-neutral-4" />
            </button>
          </div>
        )}
      </div>
    </>
  );
}

function FilterInput({
  label,
  value,
  onChange,
  placeholder,
  type = 'text',
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
}) {
  return (
    <div>
      <label className="block text-[11px] font-medium uppercase tracking-wider text-neutral-5 mb-1">
        {label}
      </label>
      <input
        type={type}
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="w-full rounded-lg border border-neutral-7 px-3 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:ring-2 focus:ring-primary/30"
      />
    </div>
  );
}
