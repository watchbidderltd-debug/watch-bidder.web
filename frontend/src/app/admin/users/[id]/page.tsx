"use client";

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  Ban,
  Calendar,
  Mail,
  ShieldCheck,
  User,
  Activity,
} from 'lucide-react';
import api from '@/lib/api';
import ConfirmModal from '@/components/admin/ConfirmModal';
import ActivityDrawer from '@/components/admin/ActivityDrawer';

interface Seller {
  id: string;
  name: string;
  email: string;
  createdAt: string;
  suspendedAt: string | null;
  suspensionDeadlineAt: string | null;
}

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export default function SellerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const [seller, setSeller] = useState<Seller | null>(null);
  const [loading, setLoading] = useState(true);
  const [isSuspended, setIsSuspended] = useState(false);

  const [suspendModal, setSuspendModal] = useState<
    'suspend' | 'unsuspend' | null
  >(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [activityOpen, setActivityOpen] = useState(false);

  useEffect(() => {
    let active = true;
    api
      .get<Seller>(`/admin/sellers/${id}`)
      .then(({ data }) => {
        if (!active) return;
        setSeller(data);
        setIsSuspended(!!data.suspendedAt);
      })
      .catch(() => {
        if (active) setSeller(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  const handleSuspendConfirm = async () => {
    if (!suspendModal || !seller) return;
    setSubmitting(true);
    setError('');
    try {
      await api.post(`/admin/sellers/${seller.id}/${suspendModal}`);
      setIsSuspended(suspendModal === 'suspend');
      setSuspendModal(null);
    } catch {
      setError('Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <p className="text-sm text-neutral-5">Loading…</p>
      </div>
    );
  }

  if (!seller) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-sm text-neutral-5">Seller not found.</p>
        <Link
          href="/admin/users"
          className="text-sm font-medium text-primary hover:underline"
        >
          Back to sellers
        </Link>
      </div>
    );
  }

  return (
    <>
      {/* Back + header */}
      <div className="mb-6">
        <Link
          href="/admin/users"
          className="inline-flex items-center gap-1 text-sm font-medium text-neutral-4 hover:text-black transition-colors mb-4"
        >
          <ArrowLeft size={15} /> Back to sellers
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-black">{seller.name}</h1>
              {isSuspended ? (
                <span className="text-xs font-semibold text-warning bg-warning/10 px-2.5 py-1 rounded-full">
                  Suspended
                </span>
              ) : (
                <span className="text-xs font-semibold text-success bg-success/10 px-2.5 py-1 rounded-full">
                  Active
                </span>
              )}
            </div>
            <p className="mt-1 text-sm text-neutral-4">
              Joined {formatDate(seller.createdAt)}
            </p>
          </div>

          <button
            onClick={() => setActivityOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-7 px-4 py-2.5 text-sm font-medium text-neutral-2 transition-colors hover:bg-neutral-9"
          >
            <Activity size={15} /> View Activity
          </button>
        </div>
      </div>

      {error && (
        <p className="mb-4 rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        {/* Contact info */}
        <div className="lg:col-span-2 rounded-xl border border-neutral-8 bg-white p-5 h-fit">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
            Contact Information
          </h2>
          <div className="space-y-3">
            <Row icon={<User size={15} />} label="Name" value={seller.name} />
            <Row icon={<Mail size={15} />} label="Email" value={seller.email} />
            <Row
              icon={<Calendar size={15} />}
              label="Joined"
              value={formatDate(seller.createdAt)}
            />
          </div>
        </div>

        {/* Account status */}
        <div className="rounded-xl border border-neutral-8 bg-white p-5 h-fit">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
            Account Status
          </h2>
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="text-sm font-medium text-black">
                {isSuspended ? 'Account suspended' : 'Account active'}
              </p>
              <p className="text-xs text-neutral-4 mt-0.5">
                {isSuspended
                  ? 'Sessions invalidated. All active auctions, bids, and transactions are frozen.'
                  : 'Seller has full platform access.'}
              </p>
            </div>
            <button
              onClick={() =>
                setSuspendModal(isSuspended ? 'unsuspend' : 'suspend')
              }
              className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                isSuspended
                  ? 'border border-success/40 text-success hover:bg-success/5'
                  : 'border border-error/40 text-error hover:bg-error/5'
              }`}
            >
              {isSuspended ? (
                <>
                  <ShieldCheck size={15} /> Lift
                </>
              ) : (
                <>
                  <Ban size={15} /> Suspend
                </>
              )}
            </button>
          </div>
        </div>
      </div>

      <ConfirmModal
        open={suspendModal !== null}
        variant={suspendModal ?? 'suspend'}
        businessName={seller.name}
        loading={submitting}
        onConfirm={handleSuspendConfirm}
        onCancel={() => {
          setSuspendModal(null);
          setError('');
        }}
      />

      <ActivityDrawer
        open={activityOpen}
        onClose={() => setActivityOpen(false)}
        endpoint={`/admin/sellers/${seller.id}/activity`}
        title="Seller Activity"
      />
    </>
  );
}

function Row({
  icon,
  label,
  value,
}: {
  icon: React.ReactNode;
  label: string;
  value: string;
}) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0 text-neutral-4">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-5">
          {label}
        </p>
        <p className="text-sm text-black break-words">{value}</p>
      </div>
    </div>
  );
}
