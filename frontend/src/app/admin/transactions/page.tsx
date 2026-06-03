"use client";

import { useEffect, useState, useCallback } from 'react';
import Link from 'next/link';
import { AlertTriangle, ChevronLeft, ChevronRight } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';

interface TransactionRow {
  id: string;
  status: string;
  amount: number;
  cancellationReason: string | null;
  paymentStatus: string | null;
  createdAt: string;
  brand: string;
  model: string;
  sellerId: string;
  sellerName: string;
  sellerEmail: string;
  dealerId: string;
  dealerName: string;
  dealerEmail: string;
  hasOpenDispute: boolean;
}

interface PaginatedResponse {
  items: TransactionRow[];
  total: number;
  page: number;
  limit: number;
}

const TABS = [
  { label: 'All',       status: 'all' },
  { label: 'Active',    status: 'active' },
  { label: 'Completed', status: 'completed' },
  { label: 'Cancelled', status: 'cancelled' },
  { label: 'Frozen',    status: 'frozen' },
];

const DISPUTE_FILTERS = [
  { label: 'All', value: 'all' },
  { label: 'Has open dispute', value: 'open' },
  { label: 'Has resolved dispute', value: 'resolved' },
];

const PAGE_SIZES = [20, 50, 100];

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function AdminTransactionsPage() {
  const [activeTab, setActiveTab] = useState('all');
  const [disputeFilter, setDisputeFilter] = useState('all');
  const [data, setData] = useState<PaginatedResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(20);

  const fetch = useCallback(
    async (p: number, l: number, status: string, disputes: string) => {
      setLoading(true);
      try {
        const { data: res } = await api.get<PaginatedResponse>(
          `/admin/transactions?page=${p}&limit=${l}&status=${status}&disputes=${disputes}`,
        );
        setData(res);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    void fetch(page, limit, activeTab, disputeFilter);
  }, [fetch, page, limit, activeTab, disputeFilter]);

  const handleTabChange = (status: string) => {
    setActiveTab(status);
    setPage(1);
  };

  const handleDisputeFilterChange = (v: string) => {
    setDisputeFilter(v);
    setPage(1);
  };

  const handleLimitChange = (l: number) => {
    setLimit(l);
    setPage(1);
  };

  const totalPages = data ? Math.ceil(data.total / limit) : 1;

  return (
    <>
      <div className="mb-6 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-black">Transactions</h1>
          {data && (
            <p className="mt-1 text-sm text-neutral-4">
              {data.total.toLocaleString()} total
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

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-neutral-8 mb-4">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.status;
          return (
            <button
              key={tab.status}
              onClick={() => handleTabChange(tab.status)}
              className={`relative px-5 py-3 text-sm transition-colors ${
                isActive
                  ? 'text-primary font-semibold'
                  : 'text-neutral-4 font-normal hover:text-neutral-2'
              }`}
            >
              {tab.label}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
              )}
            </button>
          );
        })}
      </div>

      {/* Dispute filter */}
      <div className="flex flex-wrap items-center gap-2 mb-5">
        <span className="text-[12px] font-medium uppercase tracking-wider text-neutral-5 mr-1">
          Disputes
        </span>
        {DISPUTE_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => handleDisputeFilterChange(f.value)}
            className={`inline-flex items-center px-3 py-1.5 text-[13px] font-medium rounded-lg border transition-colors ${
              disputeFilter === f.value
                ? 'border-primary text-primary bg-primary/5'
                : 'border-neutral-7 text-neutral-3 bg-white hover:bg-neutral-9'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white border border-neutral-8 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-neutral-8">
              {['ID', 'Watch', 'Status', 'Seller', 'Dealer', 'Amount', 'Date', ''].map((h) => (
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
                <td colSpan={8} className="px-4 py-8 text-center text-sm text-neutral-5">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && (!data || data.items.length === 0) && (
              <tr>
                <td colSpan={8} className="px-4 py-8 text-center text-sm text-neutral-5">
                  No transactions found.
                </td>
              </tr>
            )}
            {!loading && data?.items.map((tx) => (
              <tr
                key={tx.id}
                className="border-b border-neutral-8 last:border-0 hover:bg-neutral-9 transition-colors"
              >
                <td className="px-4 py-3.5">
                  <span className="font-mono text-[12px] text-neutral-4">
                    {tx.id.slice(0, 8)}…
                  </span>
                </td>
                <td className="px-4 py-3.5">
                  <p className="text-[13px] font-semibold text-black">
                    {tx.brand} {tx.model}
                  </p>
                </td>
                <td className="px-4 py-3.5">
                  <div className="flex items-center gap-1.5 whitespace-nowrap">
                    <StatusBadge status={tx.status} />
                    {tx.hasOpenDispute && (
                      <span title="Open dispute" className="inline-flex shrink-0 cursor-pointer">
                        <AlertTriangle size={14} className="text-error" />
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-4 py-3.5">
                  <p className="text-[13px] text-black">{tx.sellerName}</p>
                  <p className="text-[11px] text-neutral-4">{tx.sellerEmail}</p>
                </td>
                <td className="px-4 py-3.5">
                  <p className="text-[13px] text-black">{tx.dealerName}</p>
                  <p className="text-[11px] text-neutral-4">{tx.dealerEmail}</p>
                </td>
                <td className="px-4 py-3.5 text-[13px] font-medium text-black">
                  £{tx.amount.toLocaleString()}
                </td>
                <td className="px-4 py-3.5 text-[13px] text-neutral-4">
                  {formatDate(tx.createdAt)}
                </td>
                <td className="px-4 py-3.5">
                  <Link
                    href={`/admin/transactions/${tx.id}`}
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
              ? `Showing ${(page - 1) * limit + 1}–${Math.min(page * limit, data.total)} of ${data.total.toLocaleString()}`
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
          <p className="text-sm text-neutral-5 text-center py-4">No transactions found.</p>
        )}
        {!loading && data?.items.map((tx) => (
          <Link
            key={tx.id}
            href={`/admin/transactions/${tx.id}`}
            className="bg-white border border-neutral-8 rounded-lg p-4 block hover:bg-neutral-9 transition-colors"
          >
            <div className="flex items-start justify-between mb-2 gap-2">
              <p className="text-[13px] font-semibold text-black">
                {tx.brand} {tx.model}
              </p>
              <div className="flex flex-wrap items-center justify-end gap-1.5">
                <StatusBadge status={tx.status} />
                {tx.hasOpenDispute && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-error/30 bg-error/5 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-error">
                    <AlertTriangle size={10} /> Disputed
                  </span>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[13px]">
              <div>
                <span className="text-xs text-neutral-5">Seller</span>
                <div className="text-black">{tx.sellerName}</div>
              </div>
              <div>
                <span className="text-xs text-neutral-5">Amount</span>
                <div className="font-medium text-black">£{tx.amount.toLocaleString()}</div>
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
