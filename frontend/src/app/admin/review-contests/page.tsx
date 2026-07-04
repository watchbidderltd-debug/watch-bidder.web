'use client';

import { useCallback, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';

interface Row {
  id: string;
  status: string;
  outcome: string | null;
  createdAt: string;
  claimedByName: string | null;
  reviewId: string;
  rating: number;
  reviewOutcome: string;
  brand: string;
  model: string;
  reviewerName: string;
  subjectName: string;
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

const REVIEW_OUTCOME_LABEL: Record<string, string> = {
  completed: 'Completed',
  no_fault: 'Not completed',
  backed_out: 'Backed out',
};

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

export default function AdminReviewContestsPage() {
  const router = useRouter();
  const [data, setData] = useState<Page | null>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('open');
  const [page, setPage] = useState(1);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const { data: res } = await api.get<Page>('/admin/review-contests', {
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
        <h1 className="text-2xl font-bold text-black">Review contests</h1>
        <p className="text-sm text-neutral-4 mt-0.5">
          Reviews and backout flags dealers have reported as unfair. Uphold to
          keep them counting, remove to reverse their effect.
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
            No review contests found.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-neutral-9 border-b border-neutral-8">
                <tr>
                  {['Review', 'Reviewer → Reviewed', 'Item', 'Status', 'Outcome', 'Filed'].map(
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
                    onClick={() => router.push(`/admin/review-contests/${r.id}`)}
                    className="cursor-pointer hover:bg-neutral-9 transition-colors"
                  >
                    <td className="px-4 py-3">
                      <p className="text-sm font-semibold text-black flex items-center gap-1">
                        {r.rating}
                        <Star size={13} className="text-warning fill-warning" />
                      </p>
                      <p className="text-xs text-neutral-5">
                        {REVIEW_OUTCOME_LABEL[r.reviewOutcome] ??
                          r.reviewOutcome}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-sm text-neutral-3">
                      {r.reviewerName} → {r.subjectName}
                    </td>
                    <td className="px-4 py-3 text-sm text-neutral-3">
                      {r.brand} {r.model}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="px-4 py-3 text-sm text-neutral-4 capitalize">
                      {r.outcome ?? '—'}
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
