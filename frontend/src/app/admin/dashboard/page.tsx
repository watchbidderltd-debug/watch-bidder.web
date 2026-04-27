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
import api from '@/lib/api';
import ConfirmModal from '@/components/admin/ConfirmModal';

interface DealerApplication {
  id: string;
  businessName: string;
  businessCity: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  userName: string;
  userEmail: string;
}

const barHeights = [60, 80, 45, 90, 70, 55, 85];
const barDays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

export default function AdminDashboardPage() {
  const [dealers, setDealers] = useState<DealerApplication[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState('');
  const [approveTarget, setApproveTarget] = useState<DealerApplication | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    api.get<DealerApplication[]>('/admin/dealers')
      .then(({ data }) => setDealers(data))
      .catch(() => setFetchError('Failed to load dealer applications. Please refresh.'))
      .finally(() => setLoading(false));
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

  const stats = [
    { title: 'Active Auctions', value: '0', icon: Gavel },
    { title: 'In Progress', value: '0', icon: Clock },
    { title: 'Pending Dealers', value: loading ? '—' : String(pendingDealers.length), icon: UserPlus },
    { title: 'Open Disputes', value: '0', icon: AlertTriangle },
    { title: 'Transaction Value', value: '£0', icon: PoundSterling },
    { title: 'Revenue (2%)', value: '£0', icon: TrendingUp },
  ];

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
            <svg viewBox="0 0 400 160" className="w-full h-full" preserveAspectRatio="none">
              <defs>
                <linearGradient id="areaGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#00DCAB" stopOpacity="0.3" />
                  <stop offset="100%" stopColor="#00DCAB" stopOpacity="0.02" />
                </linearGradient>
              </defs>
              <path d="M0,120 Q50,100 80,90 T160,60 T240,70 T320,40 T400,50 V160 H0 Z" fill="url(#areaGrad)" />
              <path d="M0,120 Q50,100 80,90 T160,60 T240,70 T320,40 T400,50" fill="none" stroke="#00DCAB" strokeWidth="2.5" />
              <circle cx="80" cy="90" r="3" fill="#00DCAB" />
              <circle cx="160" cy="60" r="3" fill="#00DCAB" />
              <circle cx="240" cy="70" r="3" fill="#00DCAB" />
              <circle cx="320" cy="40" r="3" fill="#00DCAB" />
              <circle cx="400" cy="50" r="3" fill="#00DCAB" />
            </svg>
            <div className="absolute bottom-0 left-0 right-0 flex justify-between text-[11px] text-neutral-5 px-1">
              {['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun'].map((m) => (
                <span key={m}>{m}</span>
              ))}
            </div>
          </div>
        </div>

        {/* Active Auctions Bar Chart */}
        <div className="flex-1 bg-white border border-neutral-8 rounded-xl p-4 md:p-6">
          <h3 className="text-sm font-semibold text-black mb-4 md:mb-6">Active Auctions (This Week)</h3>
          <div className="h-[160px] md:h-[200px] flex items-end justify-between gap-2 md:gap-3 pb-6 relative">
            {barDays.map((day, i) => (
              <div key={day} className="flex-1 flex flex-col items-center gap-2">
                <div
                  className="w-full rounded-t-md bg-amber-400/80 hover:bg-amber-400 transition-colors"
                  style={{ height: `${barHeights[i]}%` }}
                />
                <span className="text-[11px] text-neutral-5">{day}</span>
              </div>
            ))}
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
                  <p className="text-[12px] text-neutral-4">{dealer.businessCity || 'Unknown'}</p>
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
