"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';

interface DealerApplication {
  id: string;
  businessName: string;
  addressFormatted: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  userName: string;
  userEmail: string;
  freeAccessEnabled: boolean;
}

const TABS = [
  { label: 'All',      status: 'all' },
  { label: 'Pending',  status: 'pending' },
  { label: 'Approved', status: 'approved' },
  { label: 'Rejected', status: 'rejected' },
];

function initials(name: string) {
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

export default function AdminDealersPage() {
  const [activeTab, setActiveTab] = useState('all');
  const [dealers, setDealers] = useState<DealerApplication[]>([]);
  const [counts, setCounts] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchAll = async () => {
      setLoading(true);
      try {
        const { data } = await api.get<DealerApplication[]>('/admin/dealers');
        setDealers(data);
        const c: Record<string, number> = { all: data.length };
        for (const d of data) c[d.status] = (c[d.status] ?? 0) + 1;
        setCounts(c);
      } finally {
        setLoading(false);
      }
    };
    void fetchAll();
  }, []);

  const filtered =
    activeTab === 'all' ? dealers : dealers.filter((d) => d.status === activeTab);

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-black">Dealer Management</h1>
        <p className="mt-1 text-sm text-neutral-4">
          Review applications and manage dealer accounts
        </p>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-neutral-8 mb-6">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.status;
          const count = counts[tab.status] ?? 0;
          return (
            <button
              key={tab.status}
              onClick={() => setActiveTab(tab.status)}
              className={`relative px-5 py-3 text-sm transition-colors ${
                isActive ? 'text-primary font-semibold' : 'text-neutral-4 font-normal hover:text-neutral-2'
              }`}
            >
              <span className="flex items-center gap-2">
                {tab.label}
                <span className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                  isActive ? 'bg-primary/10 text-primary' : 'bg-neutral-8 text-neutral-5'
                }`}>
                  {count}
                </span>
              </span>
              {isActive && <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />}
            </button>
          );
        })}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white border border-neutral-8 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-neutral-8">
              {['Dealer', 'Location', 'Status', 'Submitted', ''].map((h) => (
                <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-sm text-neutral-5">
                  Loading…
                </td>
              </tr>
            )}
            {!loading && filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-sm text-neutral-5">
                  No dealers found.
                </td>
              </tr>
            )}
            {!loading && filtered.map((dealer) => (
              <tr key={dealer.id} className="border-b border-neutral-8 last:border-0 hover:bg-neutral-9 transition-colors">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                      {initials(dealer.businessName)}
                    </div>
                    <div>
                      <p className="text-[13px] font-semibold text-black">{dealer.businessName}</p>
                      <p className="text-[11px] text-neutral-4">{dealer.userEmail}</p>
                    </div>
                  </div>
                </td>
                <td className="px-5 py-3.5 text-[13px] text-black">{dealer.addressFormatted || '—'}</td>
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-2">
                    <StatusBadge status={dealer.status} />
                    {dealer.freeAccessEnabled && (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold text-violet-700 bg-violet-100">
                        Free
                      </span>
                    )}
                  </div>
                </td>
                <td className="px-5 py-3.5 text-[13px] text-neutral-4">
                  {formatDate(dealer.submittedAt)}
                </td>
                <td className="px-5 py-3.5">
                  <Link
                    href={`/admin/dealers/${dealer.id}`}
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
            Showing {filtered.length} of {dealers.length} dealers
          </span>
          <div className="flex items-center gap-1">
            <button className="p-1.5 hover:bg-neutral-9 rounded transition-colors">
              <ChevronLeft size={16} className="text-neutral-4" />
            </button>
            <button className="w-8 h-8 flex items-center justify-center text-[13px] font-semibold text-white bg-primary rounded">
              1
            </button>
            <button className="p-1.5 hover:bg-neutral-9 rounded transition-colors">
              <ChevronRight size={16} className="text-neutral-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden flex flex-col gap-3">
        {loading && <p className="text-sm text-neutral-5 text-center py-4">Loading…</p>}
        {!loading && filtered.length === 0 && (
          <p className="text-sm text-neutral-5 text-center py-4">No dealers found.</p>
        )}
        {!loading && filtered.map((dealer) => (
          <Link
            key={dealer.id}
            href={`/admin/dealers/${dealer.id}`}
            className="bg-white border border-neutral-8 rounded-lg p-4 block hover:bg-neutral-9 transition-colors"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                {initials(dealer.businessName)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-black truncate">{dealer.businessName}</p>
                <p className="text-[11px] text-neutral-4 truncate">{dealer.userEmail}</p>
              </div>
              <div className="flex items-center gap-2">
                <StatusBadge status={dealer.status} />
                {dealer.freeAccessEnabled && (
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold text-violet-700 bg-violet-100">
                    Free
                  </span>
                )}
              </div>
            </div>
            <div className="grid grid-cols-2 gap-2 text-sm">
              <div>
                <span className="text-xs text-neutral-5">Location</span>
                <div className="text-black">{dealer.addressFormatted || '—'}</div>
              </div>
              <div>
                <span className="text-xs text-neutral-5">Submitted</span>
                <div className="text-neutral-4">{formatDate(dealer.submittedAt)}</div>
              </div>
            </div>
          </Link>
        ))}
      </div>
    </>
  );
}
