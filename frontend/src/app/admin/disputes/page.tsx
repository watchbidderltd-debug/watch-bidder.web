"use client";

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';

interface DisputeRow {
  id: string;
  status: string;
  issueCategory: string;
  createdAt: string;
  claimedBy: string | null;
  claimedByName: string | null;
  transactionId: string;
  amount: number;
  brand: string;
  model: string;
  submitterName: string;
  submitterRole: string;
}

interface Page {
  items: DisputeRow[];
  total: number;
  page: number;
  limit: number;
}

const STATUS_FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Open', value: 'open' },
  { label: 'Resolved', value: 'resolved' },
];

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminDisputesPage() {
  const [data, setData] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('open');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get<Page>('/admin/disputes', {
        params: { page, limit: 20, status: statusFilter },
      });
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => { void load(); }, [load]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / 20)) : 1;

  function handleFilter(value: string) {
    setStatusFilter(value);
    setPage(1);
  }

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-black">Disputes</h1>
        <p className="text-sm text-neutral-4 mt-1">
          {data ? `${data.total} dispute${data.total !== 1 ? 's' : ''}` : ''}
        </p>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center gap-2 sm:gap-3 mb-6">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => handleFilter(f.value)}
            className={`inline-flex items-center gap-1.5 px-4 py-2 text-[13px] font-medium rounded-lg border transition-colors ${
              statusFilter === f.value
                ? 'border-primary text-primary bg-primary/5'
                : 'border-neutral-7 text-neutral-3 bg-white hover:bg-neutral-9'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="hidden md:block bg-white border border-neutral-8 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-neutral-8">
              {['ID', 'Watch', 'Status', 'Filed by', 'Claimed by', 'Filed at', ''].map((h) => (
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
            {loading ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-neutral-5">
                  Loading…
                </td>
              </tr>
            ) : !data || data.items.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-8 text-center text-sm text-neutral-5">
                  No disputes found.
                </td>
              </tr>
            ) : (
              data.items.map((d) => (
                <tr key={d.id} className="border-b border-neutral-8 last:border-0 hover:bg-neutral-9/50 transition-colors">
                  <td className="px-4 py-3 font-mono text-[12px] text-neutral-4">
                    #{d.id.slice(0, 8)}
                  </td>
                  <td className="px-4 py-3 text-[13px] font-medium text-black">
                    {d.brand} {d.model}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={d.status} />
                  </td>
                  <td className="px-4 py-3 text-[13px] text-neutral-3">
                    <span className="capitalize">{d.submitterRole}</span>
                    <span className="text-neutral-5 ml-1">— {d.submitterName}</span>
                  </td>
                  <td className="px-4 py-3 text-[13px] text-neutral-3">
                    {d.claimedByName ?? <span className="text-neutral-5">Unclaimed</span>}
                  </td>
                  <td className="px-4 py-3 text-[13px] text-neutral-4">
                    {formatDate(d.createdAt)}
                  </td>
                  <td className="px-4 py-3">
                    <Link
                      href={`/admin/disputes/${d.id}`}
                      className="text-[12px] font-semibold text-primary hover:underline"
                    >
                      View
                    </Link>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>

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
                <>
                  {i > 0 && arr[i - 1] !== p - 1 && (
                    <span key={`ellipsis-${p}`} className="px-1 text-neutral-5 text-[13px]">…</span>
                  )}
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    className={`w-8 h-8 flex items-center justify-center text-[13px] font-semibold rounded transition-colors ${
                      p === page ? 'text-white bg-primary' : 'text-neutral-4 hover:bg-neutral-9'
                    }`}
                  >
                    {p}
                  </button>
                </>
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
        ) : !data || data.items.length === 0 ? (
          <p className="text-sm text-neutral-5 text-center py-4">No disputes found.</p>
        ) : (
          data.items.map((d) => (
            <Link
              key={d.id}
              href={`/admin/disputes/${d.id}`}
              className="block bg-white border border-neutral-8 rounded-xl p-4"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-[13px] font-semibold text-black">
                  {d.brand} {d.model}
                </span>
                <StatusBadge status={d.status} />
              </div>
              <p className="text-[12px] text-neutral-4 mb-1">
                Filed by {d.submitterRole} — {d.submitterName}
              </p>
              <p className="text-[12px] text-neutral-5">{formatDate(d.createdAt)}</p>
            </Link>
          ))
        )}
      </div>
    </>
  );
}
