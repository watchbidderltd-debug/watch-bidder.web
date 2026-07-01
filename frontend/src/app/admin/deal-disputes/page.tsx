'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';
import { fmtGbp } from '@/lib/inventory';

interface Row {
  id: string;
  status: string;
  issueCategory: string;
  createdAt: string;
  claimedByName: string | null;
  dealId: string;
  brand: string;
  model: string;
  agreedPrice: number;
  dealStatus: string;
  ownerName: string;
  buyerName: string;
  submitterName: string;
}

interface Page {
  items: Row[];
  total: number;
  page: number;
  limit: number;
}

const STATUS_FILTERS = [
  { label: 'Open', value: 'open' },
  { label: 'Resolved', value: 'resolved' },
  { label: 'All', value: 'all' },
];

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminDealDisputesPage() {
  const router = useRouter();
  const [data, setData] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('open');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get<Page>('/admin/deal-disputes', {
        params: { page, limit: 20, status: statusFilter },
      });
      setData(res);
    } finally {
      setLoading(false);
    }
  }, [page, statusFilter]);

  useEffect(() => {
    void load();
  }, [load]);

  const totalPages = data ? Math.max(1, Math.ceil(data.total / data.limit)) : 1;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-black">Deal disputes</h1>
        <p className="text-sm text-neutral-4 mt-0.5">
          Disputes raised on direct dealer-to-dealer deals.
        </p>
      </div>

      <div className="flex gap-2">
        {STATUS_FILTERS.map((f) => (
          <button
            key={f.value}
            onClick={() => {
              setStatusFilter(f.value);
              setPage(1);
            }}
            className={`px-3 py-1.5 text-sm font-semibold rounded-lg transition-colors ${
              statusFilter === f.value
                ? 'bg-primary text-white'
                : 'bg-white border border-neutral-8 text-neutral-4 hover:text-black'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      <div className="bg-white border border-neutral-8 rounded-xl overflow-hidden">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
          </div>
        ) : !data || data.items.length === 0 ? (
          <p className="text-sm text-neutral-4 text-center py-16">
            No deal disputes found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-neutral-9 border-b border-neutral-8">
                <tr>
                  {['Item', 'Dealers', 'Price', 'Submitter', 'Status', 'Filed'].map(
                    (h) => (
                      <th
                        key={h}
                        className="px-4 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider"
                      >
                        {h}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-8">
                {data.items.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => router.push(`/admin/deal-disputes/${r.id}`)}
                    className="cursor-pointer hover:bg-neutral-9 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="text-sm font-semibold text-black">
                        {r.brand} {r.model}
                      </p>
                      <p className="text-xs text-neutral-5">{r.issueCategory}</p>
                    </td>
                    <td className="px-4 py-3 text-sm text-neutral-3">
                      {r.ownerName} ↔ {r.buyerName}
                    </td>
                    <td className="px-4 py-3 text-sm font-semibold text-black">
                      {fmtGbp(r.agreedPrice)}
                    </td>
                    <td className="px-4 py-3 text-sm text-neutral-3">
                      {r.submitterName}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-neutral-4">
                      {formatDate(r.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {data && totalPages > 1 && (
        <div className="flex items-center justify-between">
          <p className="text-sm text-neutral-4">
            Page {data.page} of {totalPages} · {data.total} total
          </p>
          <div className="flex gap-2">
            <button
              disabled={page <= 1}
              onClick={() => setPage((p) => p - 1)}
              className="p-2 rounded-lg border border-neutral-8 disabled:opacity-40 hover:bg-neutral-9"
            >
              <ChevronLeft size={16} />
            </button>
            <button
              disabled={page >= totalPages}
              onClick={() => setPage((p) => p + 1)}
              className="p-2 rounded-lg border border-neutral-8 disabled:opacity-40 hover:bg-neutral-9"
            >
              <ChevronRight size={16} />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
