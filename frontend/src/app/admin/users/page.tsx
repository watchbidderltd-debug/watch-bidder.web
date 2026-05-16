"use client";

import { useEffect, useState } from 'react';
import { Ban, ShieldCheck } from 'lucide-react';
import api from '@/lib/api';
import ConfirmModal from '@/components/admin/ConfirmModal';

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

export default function AdminUsersPage() {
  const [sellers, setSellers] = useState<Seller[]>([]);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<{ variant: 'suspend' | 'unsuspend'; seller: Seller } | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<Seller[]>('/admin/sellers')
      .then(({ data }) => setSellers(data))
      .finally(() => setLoading(false));
  }, []);

  const handleConfirm = async () => {
    if (!modal) return;
    setSubmitting(true);
    setError('');
    try {
      await api.post(`/admin/sellers/${modal.seller.id}/${modal.variant}`);
      setSellers((prev) =>
        prev.map((s) =>
          s.id === modal.seller.id
            ? { ...s, suspendedAt: modal.variant === 'suspend' ? new Date().toISOString() : null }
            : s,
        ),
      );
      setModal(null);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-black">Sellers</h1>
        <p className="mt-1 text-sm text-neutral-4">All registered seller accounts.</p>
      </div>

      {error && (
        <p className="mb-4 rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}

      {/* Desktop table */}
      <div className="hidden md:block bg-white border border-neutral-8 rounded-xl overflow-hidden">
        <table className="w-full">
          <thead>
            <tr className="border-b border-neutral-8">
              {['Name', 'Email', 'Joined', 'Status', 'Actions'].map((h) => (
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
                  {s.suspendedAt ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-warning bg-warning/10 px-2.5 py-1 rounded-full">
                      Suspended
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-success bg-success/10 px-2.5 py-1 rounded-full">
                      Active
                    </span>
                  )}
                </td>
                <td className="px-5 py-3.5">
                  <button
                    onClick={() => setModal({ variant: s.suspendedAt ? 'unsuspend' : 'suspend', seller: s })}
                    className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      s.suspendedAt
                        ? 'border border-success/40 text-success hover:bg-success/5'
                        : 'border border-error/40 text-error hover:bg-error/5'
                    }`}
                  >
                    {s.suspendedAt
                      ? <><ShieldCheck size={13} /> Lift</>
                      : <><Ban size={13} /> Suspend</>
                    }
                  </button>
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
          <div key={s.id} className="bg-white border border-neutral-8 rounded-lg p-4">
            <div className="flex items-center gap-3 mb-3">
              <div className="w-8 h-8 rounded-full bg-primary/10 text-primary flex items-center justify-center text-xs font-semibold shrink-0">
                {getInitials(s.name)}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[13px] font-semibold text-black">{s.name}</p>
                <p className="text-[11px] text-neutral-4">{s.email}</p>
              </div>
              {s.suspendedAt ? (
                <span className="text-xs font-semibold text-warning bg-warning/10 px-2 py-0.5 rounded-full">Suspended</span>
              ) : (
                <span className="text-xs font-semibold text-success bg-success/10 px-2 py-0.5 rounded-full">Active</span>
              )}
            </div>
            <div className="flex items-center justify-between">
              <span className="text-xs text-neutral-5">Joined {formatDate(s.createdAt)}</span>
              <button
                onClick={() => setModal({ variant: s.suspendedAt ? 'unsuspend' : 'suspend', seller: s })}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  s.suspendedAt
                    ? 'border border-success/40 text-success hover:bg-success/5'
                    : 'border border-error/40 text-error hover:bg-error/5'
                }`}
              >
                {s.suspendedAt ? <><ShieldCheck size={13} /> Lift</> : <><Ban size={13} /> Suspend</>}
              </button>
            </div>
          </div>
        ))}
      </div>

      {modal && (
        <ConfirmModal
          open
          variant={modal.variant}
          businessName={modal.seller.name}
          loading={submitting}
          onConfirm={handleConfirm}
          onCancel={() => { setModal(null); setError(''); }}
        />
      )}
    </>
  );
}
