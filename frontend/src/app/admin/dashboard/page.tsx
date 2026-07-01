"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  Gavel,
  Clock,
  UserPlus,
  AlertTriangle,
  PoundSterling,
  TrendingUp,
} from 'lucide-react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import api from '@/lib/api';
import ConfirmModal from '@/components/admin/ConfirmModal';

interface DealerApplication {
  id: string;
  businessName: string;
  addressFormatted: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  userName: string;
  userEmail: string;
}

interface DashboardMetrics {
  activeAuctions: number;
  inProgressTransactions: number;
  openDisputes: number;
  transactionValue: { last30Days: number; lifetime: number };
  platformRevenue: { last30Days: number; lifetime: number };
  transactionVolumeSeries: { month: string; count: number; value: number }[];
  activeAuctionsSeries: { date: string; count: number }[];
}

const gbp = (n: number) =>
  `£${n.toLocaleString('en-GB', { maximumFractionDigits: 0 })}`;

// 'YYYY-MM' → 'Jan'
const monthLabel = (ym: string) =>
  new Date(`${ym}-01T00:00:00Z`).toLocaleDateString('en-GB', {
    month: 'short',
    timeZone: 'UTC',
  });

// 'YYYY-MM-DD' → 'Mon'
const dayLabel = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString('en-GB', {
    weekday: 'short',
    timeZone: 'UTC',
  });

export default function AdminDashboardPage() {
  const [dealers, setDealers] = useState<DealerApplication[]>([]);
  const [metrics, setMetrics] = useState<DashboardMetrics | null>(null);
  const [loading, setLoading] = useState(true);
  const [metricsLoading, setMetricsLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [approveTarget, setApproveTarget] = useState<DealerApplication | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get<DealerApplication[]>('/admin/dealers')
      .then(({ data }) => setDealers(data))
      .catch(() => setFetchError('Failed to load dealer applications. Please refresh.'))
      .finally(() => setLoading(false));

    api.get<DashboardMetrics>('/admin/dashboard/metrics')
      .then(({ data }) => setMetrics(data))
      .catch(() => {})
      .finally(() => setMetricsLoading(false));
  }, []);

  const pendingDealers = dealers.filter((d) => d.status === 'pending');

  const handleApprove = async () => {
    if (!approveTarget) return;
    setSubmitting(true);
    try {
      await api.post(`/admin/dealers/${approveTarget.id}/approve`);
      setDealers((prev) =>
        prev.map((d) => d.id === approveTarget.id ? { ...d, status: 'approved' } : d),
      );
      setApproveTarget(null);
    } finally {
      setSubmitting(false);
    }
  };

  const m = (v: number) => (metricsLoading ? '—' : String(v));
  const mGbp = (v: number) => (metricsLoading ? '—' : gbp(v));

  const stats = [
    { title: 'Active Auctions', value: m(metrics?.activeAuctions ?? 0), icon: Gavel },
    { title: 'In Progress', value: m(metrics?.inProgressTransactions ?? 0), icon: Clock },
    { title: 'Pending Dealers', value: loading ? '—' : String(pendingDealers.length), icon: UserPlus },
    { title: 'Open Disputes', value: m(metrics?.openDisputes ?? 0), icon: AlertTriangle },
    { title: 'Transaction Value', value: mGbp(metrics?.transactionValue.last30Days ?? 0), icon: PoundSterling },
    { title: 'Revenue (4%)', value: mGbp(metrics?.platformRevenue.last30Days ?? 0), icon: TrendingUp },
  ];

  // Recharts data — label each point for the X axis.
  const volumeData = (metrics?.transactionVolumeSeries ?? []).map((p) => ({
    label: monthLabel(p.month),
    value: p.value,
    count: p.count,
  }));
  const volumeHasData = volumeData.some((p) => p.value > 0);

  const auctionData = (metrics?.activeAuctionsSeries ?? []).map((d) => ({
    label: dayLabel(d.date),
    count: d.count,
  }));
  const auctionHasData = auctionData.some((d) => d.count > 0);

  if (fetchError) {
    return (
      <div className="rounded-xl border border-error/20 bg-error/5 px-6 py-5 text-sm text-error">
        {fetchError}
      </div>
    );
  }

  return (
    <>
      {/* Stat Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-3 md:gap-5 mb-6 md:mb-8">
        {stats.map((stat) => (
          <div key={stat.title} className="bg-white border border-neutral-8 rounded-xl p-5 flex flex-col gap-2">
            <div className="flex items-start justify-between">
              <span className="text-[13px] text-neutral-4">{stat.title}</span>
              <span className="text-neutral-6">
                <stat.icon size={20} />
              </span>
            </div>
            <span className="text-2xl font-bold text-black">{stat.value}</span>
          </div>
        ))}
      </div>

      {/* Charts */}
      <div className="flex flex-col lg:flex-row gap-5 mb-6 md:mb-8">
        {/* Transaction Volume */}
        <div className="flex-1 bg-white border border-neutral-8 rounded-xl p-4 md:p-6">
          <h3 className="text-sm font-semibold text-black mb-4 md:mb-6">Transaction Volume (Monthly)</h3>
          <div className="h-[160px] md:h-[200px] relative">
            {metricsLoading ? (
              <div className="h-full flex items-center justify-center text-sm text-neutral-5">Loading…</div>
            ) : (
              <>
                {!volumeHasData && (
                  <div className="absolute inset-0 flex items-center justify-center text-sm text-neutral-5 pointer-events-none z-10">
                    No completed transactions yet
                  </div>
                )}
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={volumeData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <defs>
                      <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#00DCAB" stopOpacity={0.3} />
                        <stop offset="100%" stopColor="#00DCAB" stopOpacity={0.02} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#737373' }} tickLine={false} axisLine={false} />
                    <YAxis tick={{ fontSize: 11, fill: '#737373' }} tickLine={false} axisLine={false} width={48} tickFormatter={(v: number) => gbp(v)} />
                    <Tooltip formatter={(v: unknown) => [gbp(Number(v)), 'Volume']} cursor={{ stroke: '#E5E5E5' }} />
                    <Area type="monotone" dataKey="value" stroke="#00DCAB" strokeWidth={2.5} fill="url(#areaGrad)" dot={{ r: 3, fill: '#00DCAB' }} />
                  </AreaChart>
                </ResponsiveContainer>
              </>
            )}
          </div>
        </div>

        {/* Active Auctions Bar Chart */}
        <div className="flex-1 bg-white border border-neutral-8 rounded-xl p-4 md:p-6">
          <h3 className="text-sm font-semibold text-black mb-4 md:mb-6">Active Auctions (This Week)</h3>
          <div className="h-[160px] md:h-[200px] relative">
            {metricsLoading ? (
              <div className="h-full flex items-center justify-center text-sm text-neutral-5">Loading…</div>
            ) : (
              <>
                {!auctionHasData && (
                  <div className="absolute inset-0 flex items-center justify-center text-sm text-neutral-5 pointer-events-none z-10">
                    No auctions created this week
                  </div>
                )}
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={auctionData} margin={{ top: 8, right: 8, left: 8, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#F0F0F0" vertical={false} />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: '#737373' }} tickLine={false} axisLine={false} />
                    <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#737373' }} tickLine={false} axisLine={false} width={28} />
                    <Tooltip formatter={(v: unknown) => [Number(v), 'Auctions']} cursor={{ fill: '#F5F5F5' }} />
                    <Bar dataKey="count" fill="#fbbf24" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Pending Dealers + Open Disputes */}
      <div className="flex flex-col lg:flex-row gap-5 mb-6 md:mb-8">
        {/* Pending Dealer Applications */}
        <div className="flex-1 bg-white border border-neutral-8 rounded-xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-semibold text-black">Pending Dealer Applications</h3>
            <Link href="/admin/dealers" className="text-xs font-semibold text-primary hover:underline">
              VIEW ALL
            </Link>
          </div>
          <div className="space-y-4">
            {loading && (
              <p className="text-sm text-neutral-5">Loading…</p>
            )}
            {!loading && pendingDealers.length === 0 && (
              <p className="text-sm text-neutral-5">No dealer applications.</p>
            )}
            {!loading && pendingDealers.map((dealer) => (
              <div
                key={dealer.id}
                className="flex items-center justify-between py-3 border-b border-neutral-8 last:border-b-0"
              >
                <div>
                  <p className="text-[13px] font-semibold text-black">{dealer.businessName}</p>
                  <p className="text-[12px] text-neutral-4">{dealer.addressFormatted || '—'}</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setApproveTarget(dealer)}
                    className="px-3 py-1.5 text-[12px] font-semibold bg-success/10 text-success rounded-lg hover:bg-success/20 transition-colors"
                  >
                    Approve
                  </button>
                  <Link
                    href={`/admin/dealers/${dealer.id}`}
                    className="px-3 py-1.5 text-[12px] font-semibold border border-neutral-7 text-neutral-3 rounded-lg hover:bg-neutral-9 transition-colors"
                  >
                    Review
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Open Disputes */}
        <div className="flex-1 bg-white border border-neutral-8 rounded-xl p-4 md:p-6">
          <div className="flex items-center justify-between mb-5">
            <h3 className="text-sm font-semibold text-black">Open Disputes</h3>
            <Link href="/admin/disputes" className="text-xs font-semibold text-primary hover:underline">
              VIEW ALL
            </Link>
          </div>
          <div className="space-y-4">
            <p className="text-sm text-neutral-5">No open disputes.</p>
          </div>
        </div>
      </div>

      {/* Recent Transactions */}
      <div className="bg-white border border-neutral-8 rounded-xl overflow-hidden">
        <div className="px-4 md:px-6 py-4 border-b border-neutral-8">
          <h3 className="text-sm font-semibold text-black">Recent Transactions</h3>
        </div>
        <div className="px-6 py-8 text-center">
          <p className="text-sm text-neutral-5">No transactions yet.</p>
        </div>
      </div>

      <ConfirmModal
        open={approveTarget !== null}
        variant="approve"
        businessName={approveTarget?.businessName ?? ''}
        loading={submitting}
        onConfirm={handleApprove}
        onCancel={() => setApproveTarget(null)}
      />
    </>
  );
}
