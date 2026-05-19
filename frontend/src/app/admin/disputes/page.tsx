"use client";

import { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, ChevronUp, ChevronDown } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';

interface DisputeRow {
  id: string;
  status: string;
  disputeType: string;
  issueCategory: string;
  createdAt: string;
  updatedAt: string;
  claimedBy: string | null;
  claimedByName: string | null;
  transactionId: string;
  brand: string;
  model: string;
  reference: string;
  sellerName: string;
  dealerName: string;
  submitterName: string;
  submitterRole: string;
}

interface Page {
  items: DisputeRow[];
  total: number;
  page: number;
  limit: number;
  hasActiveFilters: boolean;
}

interface Claimant {
  id: string;
  name: string;
}

const STATUS_FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'Resolved', value: 'resolved' },
];

const TYPE_FILTERS = [
  { label: 'All types', value: 'all' },
  { label: 'Verification rejection', value: 'verification_rejection' },
  { label: 'Mid-transaction', value: 'mid_transaction' },
];

const DISPUTE_TYPE_LABELS: Record<string, string> = {
  verification_rejection: 'Verification rejection',
  mid_transaction: 'Mid-transaction',
};

type SortBy = 'filed_at' | 'last_update' | 'status';
type SortDir = 'asc' | 'desc';

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

function SortHeader({
  label,
  col,
  sortBy,
  sortDir,
  onSort,
}: {
  label: string;
  col: SortBy;
  sortBy: SortBy;
  sortDir: SortDir;
  onSort: (col: SortBy) => void;
}) {
  const active = sortBy === col;
  return (
    <th
      className="px-4 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider cursor-pointer select-none hover:text-neutral-2 transition-colors"
      onClick={() => onSort(col)}
    >
      <span className="inline-flex items-center gap-1">
        {label}
        {active ? (
          sortDir === 'desc' ? (
            <ChevronDown size={12} />
          ) : (
            <ChevronUp size={12} />
          )
        ) : (
          <span className="opacity-30">
            <ChevronDown size={12} />
          </span>
        )}
      </span>
    </th>
  );
}

export default function AdminDisputesPage() {
  const router = useRouter();
  const [data, setData] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [claimants, setClaimants] = useState<Claimant[]>([]);

  const [statusFilter, setStatusFilter] = useState('open');
  const [typeFilter, setTypeFilter] = useState('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [claimedByFilter, setClaimedByFilter] = useState('all');
  const [sortBy, setSortBy] = useState<SortBy>('filed_at');
  const [sortDir, setSortDir] = useState<SortDir>('desc');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get<Page>('/admin/disputes', {
        params: {
          page,
          limit: 20,
          status: statusFilter,
          disputeType: typeFilter,
          dateFrom: dateFrom || undefined,
          dateTo: dateTo || undefined,
          claimedBy: claimedByFilter,
          sortBy,
          sortDir,
        },
      });
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter, typeFilter, dateFrom, dateTo, claimedByFilter, sortBy, sortDir]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    void api.get<Claimant[]>('/admin/disputes/claimants').then(({ data: c }) => setClaimants(c));
  }, []);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / 20)) : 1;

  function handleFilter(setter: (v: string) => void) {
    return (v: string) => { setter(v); setPage(1); };
  }

  function handleSort(col: SortBy) {
    if (sortBy === col) {
      setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
    } else {
      setSortBy(col);
      setSortDir('desc');
    }
    setPage(1);
  }

  const genuinelyEmpty = data && data.total === 0 && !data.hasActiveFilters;
  const filterEmpty = data && data.total === 0 && data.hasActiveFilters;

  const pillCls = (active: boolean) =>
    `inline-flex items-center px-3 py-1.5 text-[13px] font-medium rounded-lg border transition-colors ${
      active
        ? 'border-primary text-primary bg-primary/5'
        : 'border-neutral-7 text-neutral-3 bg-white hover:bg-neutral-9'
    }`;

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-black">Disputes</h1>
        {data && (
          <p className="text-sm text-neutral-4 mt-1">
            {data.total} dispute{data.total !== 1 ? 's' : ''}
          </p>
        )}
      </div>

      {/* Filters */}
      <div className="mb-5 space-y-3">
        {/* Row 1: Status + Type */}
        <div className="flex flex-wrap items-center gap-2">
          {STATUS_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => handleFilter(setStatusFilter)(f.value)}
              className={pillCls(statusFilter === f.value)}
            >
              {f.label}
            </button>
          ))}
          <div className="w-px h-5 bg-neutral-7 mx-1" />
          {TYPE_FILTERS.map((f) => (
            <button
              key={f.value}
              onClick={() => handleFilter(setTypeFilter)(f.value)}
              className={pillCls(typeFilter === f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>

        {/* Row 2: Date range + Claimed by */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2">
            <span className="text-[12px] text-neutral-5 font-medium">Filed</span>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => { setDateFrom(e.target.value); setPage(1); }}
              className="rounded-lg border border-neutral-7 bg-white px-2.5 py-1.5 text-[13px] text-neutral-2 outline-none focus:border-primary"
            />
            <span className="text-[12px] text-neutral-5">to</span>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => { setDateTo(e.target.value); setPage(1); }}
              className="rounded-lg border border-neutral-7 bg-white px-2.5 py-1.5 text-[13px] text-neutral-2 outline-none focus:border-primary"
            />
            {(dateFrom || dateTo) && (
              <button
                onClick={() => { setDateFrom(''); setDateTo(''); setPage(1); }}
                className="text-[12px] text-neutral-5 hover:text-neutral-2"
              >
                Clear
              </button>
            )}
          </div>

          <select
            value={claimedByFilter}
            onChange={(e) => handleFilter(setClaimedByFilter)(e.target.value)}
            className="rounded-lg border border-neutral-7 bg-white px-2.5 py-1.5 text-[13px] text-neutral-2 outline-none focus:border-primary"
          >
            <option value="all">All claimants</option>
            <option value="unclaimed">Unclaimed</option>
            {claimants.map((c) => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="hidden md:block bg-white border border-neutral-8 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
        <table className="w-full min-w-250">
          <thead>
            <tr className="border-b border-neutral-8">
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider">ID</th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider">Transaction</th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider">Parties</th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider">Watch</th>
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider">Type</th>
              <SortHeader label="State" col="status" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <SortHeader label="Filed at" col="filed_at" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <SortHeader label="Last update" col="last_update" sortBy={sortBy} sortDir={sortDir} onSort={handleSort} />
              <th className="px-4 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider">Claimed by</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-sm text-neutral-5">
                  Loading…
                </td>
              </tr>
            ) : genuinelyEmpty ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-sm text-neutral-5">
                  No disputes have been filed yet.
                </td>
              </tr>
            ) : filterEmpty ? (
              <tr>
                <td colSpan={9} className="px-4 py-8 text-center text-sm text-neutral-5">
                  No disputes match the current filters.
                </td>
              </tr>
            ) : (
              data?.items.map((d) => (
                <tr
                  key={d.id}
                  onClick={() => router.push(`/admin/disputes/${d.id}`)}
                  className="border-b border-neutral-8 last:border-0 hover:bg-neutral-9/50 transition-colors cursor-pointer"
                >
                  <td className="px-4 py-3 font-mono text-[12px] text-neutral-4">
                    #{d.id.slice(0, 8)}
                  </td>
                  <td className="px-4 py-3 font-mono text-[12px] text-neutral-4">
                    #{d.transactionId.slice(0, 8)}
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[13px] text-neutral-2">
                      {d.sellerName}
                    </p>
                    <p className="text-[12px] text-neutral-5">
                      {d.dealerName}
                    </p>
                  </td>
                  <td className="px-4 py-3">
                    <p className="text-[13px] font-medium text-black">
                      {d.brand} {d.model}
                    </p>
                    {d.reference && (
                      <p className="text-[11px] text-neutral-5 truncate max-w-35">
                        {d.reference}
                      </p>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <span className="inline-flex items-center rounded-full bg-neutral-9 border border-neutral-7 px-2 py-0.5 text-[11px] font-medium text-neutral-3">
                      {DISPUTE_TYPE_LABELS[d.disputeType] ?? d.disputeType}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="px-4 py-3 text-[13px] text-neutral-4">
                    {formatDate(d.createdAt)}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-neutral-4">
                    {formatDate(d.updatedAt)}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-neutral-3">
                    {d.claimedByName ?? (
                      <span className="text-neutral-5">Unclaimed</span>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        </div>

        <div className="flex items-center justify-between px-5 py-3 border-t border-neutral-8">
          <span className="text-[13px] text-neutral-5">
            Showing {data ? Math.min((page - 1) * 20 + 1, data.total) : 0}–
            {data ? Math.min(page * 20, data.total) : 0} of {data?.total ?? 0}
          </span>
          <div className="flex items-center gap-1">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="p-1.5 hover:bg-neutral-9 rounded transition-colors disabled:opacity-40"
            >
              <ChevronLeft size={16} className="text-neutral-4" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => i + 1)
              .filter((p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1)
              .map((p, i, arr) => (
                <span key={p} className="contents">
                  {i > 0 && arr[i - 1] !== p - 1 && (
                    <span className="px-1 text-neutral-5 text-[13px]">…</span>
                  )}
                  <button
                    onClick={() => setPage(p)}
                    className={`w-8 h-8 flex items-center justify-center text-[13px] font-semibold rounded transition-colors ${
                      p === page ? 'text-white bg-primary' : 'text-neutral-4 hover:bg-neutral-9'
                    }`}
                  >
                    {p}
                  </button>
                </span>
              ))}
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page === totalPages}
              className="p-1.5 hover:bg-neutral-9 rounded transition-colors disabled:opacity-40"
            >
              <ChevronRight size={16} className="text-neutral-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile */}
      <div className="md:hidden space-y-3">
        {loading ? (
          <p className="text-sm text-neutral-5 text-center py-4">Loading…</p>
        ) : genuinelyEmpty ? (
          <p className="text-sm text-neutral-5 text-center py-4">
            No disputes have been filed yet.
          </p>
        ) : filterEmpty ? (
          <p className="text-sm text-neutral-5 text-center py-4">
            No disputes match the current filters.
          </p>
        ) : (
          data?.items.map((d) => (
            <div
              key={d.id}
              onClick={() => router.push(`/admin/disputes/${d.id}`)}
              className="block bg-white border border-neutral-8 rounded-xl p-4 cursor-pointer hover:bg-neutral-9/30 transition-colors"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[13px] font-semibold text-black">
                  {d.brand} {d.model}
                </span>
                <StatusBadge status={d.status} />
              </div>
              <p className="text-[12px] text-neutral-4 mb-0.5">
                {d.sellerName} / {d.dealerName}
              </p>
              <p className="text-[12px] text-neutral-5 mb-1">
                {DISPUTE_TYPE_LABELS[d.disputeType] ?? d.disputeType}
              </p>
              <p className="text-[12px] text-neutral-5">{formatDate(d.createdAt)}</p>
            </div>
          ))
        )}
      </div>
    </>
  );
}
