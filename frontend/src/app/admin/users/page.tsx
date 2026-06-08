"use client";

import { useEffect, useState } from 'react';
import Link from 'next/link';
import api from '@/lib/api';

interface Seller {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  suspendedAt: string | null;
  suspensionDeadlineAt: string | null;
}

function getInitials(name: string) {
  return name.split(' ').map((w) => w[0]).join('').toUpperCase().slice(0, 2);
}

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric',
  });
}

function StatusPill({ suspended }: { suspended: boolean }) {
  return suspended ? (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-warning bg-warning/10 px-2.5 py-1 rounded-full">
      Suspended
    </span>
  ) : (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success bg-success/10 px-2.5 py-1 rounded-full">
      Active
    </span>
  );
}

export default function AdminUsersPage() {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get<Seller[]>('/admin/sellers')
      .then(({ data }) => setSellers(data))
      .finally(() => setLoading(false));
  }, []);

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-black">Sellers</h1>
        <p className="mt-1 text-sm text-neutral-4">All registered seller accounts.</p>
      </div>

      {/* Desktop table */}
      <div className="hidden md:block bg-white border border-neutral-8 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-neutral-8">
              {['Name', 'Email', 'Joined', 'Status', ''].map((h) => (
                <th key={h} className="px-5 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-sm text-neutral-5">Loading…</td>
              </tr>
            ) : sellers.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-8 text-center text-sm text-neutral-5">No sellers found.</td>
              </tr>
            ) : sellers.map((s) => (
              <tr key={s.id} className="border-b border-neutral-8 last:border-b-0 hover:bg-neutral-9 transition-colors">
                <td className="px-5 py-3.5">
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                      {getInitials(s.name)}
                    </div>
                    <p className="text-[13px] font-semibold text-black">{s.name}</p>
                  </div>
                </td>
                <td className="px-5 py-3.5 text-[13px] text-neutral-4">{s.email}</td>
                <td className="px-5 py-3.5 text-[13px] text-neutral-4">{formatDate(s.createdAt)}</td>
                <td className="px-5 py-3.5">
                  <StatusPill suspended={!!s.suspendedAt} />
                </td>
                <td className="px-5 py-3.5">
                  <Link
                    href={`/admin/users/${s.id}`}
                    className="text-[13px] font-medium text-primary hover:underline"
                  >
                    View
                  </Link>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="px-5 py-3 border-t border-neutral-8">
          <span className="text-[13px] text-neutral-5">
            {sellers.length} seller{sellers.length !== 1 ? 's' : ''}
          </span>
        </div>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden flex flex-col gap-3">
        {loading ? (
          <p className="text-sm text-neutral-5 text-center py-4">Loading…</p>
        ) : sellers.length === 0 ? (
          <p className="text-sm text-neutral-5 text-center py-4">No sellers found.</p>
        ) : sellers.map((s) => (
          <Link
            key={s.id}
            href={`/admin/users/${s.id}`}
            className="bg-white border border-neutral-8 rounded-lg p-4 block hover:bg-neutral-9 transition-colors"
          >
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                {getInitials(s.name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-black truncate">{s.name}</p>
                <p className="text-[11px] text-neutral-4 truncate">{s.email}</p>
              </div>
              <StatusPill suspended={!!s.suspendedAt} />
            </div>
            <span className="text-xs text-neutral-5">Joined {formatDate(s.createdAt)}</span>
          </Link>
        ))}
      </div>
    </>
  );
}
