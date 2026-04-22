"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Download, FileText, MapPin, Mail, Phone, User, Building2 } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';
import ConfirmModal from '@/components/admin/ConfirmModal';

interface DealerApplication {
  id: string;
  userId: string;
  businessName: string;
  businessCity: string;
  addressFormatted: string;
  verificationDocuments: string[];
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  userName: string;
  userEmail: string;
  userPhone: string | null;
}

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function isPdf(url: string) {
  return url.toLowerCase().includes('.pdf') || url.toLowerCase().includes('pdf');
}

export default function DealerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [dealer, setDealer] = useState<DealerApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<'approve' | 'reject' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get<DealerApplication>(`/admin/dealers/${id}`)
      .then(({ data }) => setDealer(data))
      .finally(() => setLoading(false));
  }, [id]);

  const handleDecision = async () => {
    if (!modal || !dealer) return;
    setSubmitting(true);
    setError('');
    try {
      await api.post(`/admin/dealers/${dealer.id}/${modal}`);
      setModal(null);
      router.push('/admin/dealers');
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

  if (!dealer) {
    return (
      <div className="flex flex-col items-center justify-center py-20 gap-4">
        <p className="text-sm text-neutral-5">Application not found.</p>
        <Link href="/admin/dealers" className="text-sm font-medium text-primary hover:underline">
          Back to dealers
        </Link>
      </div>
    );
  }

  const isPending = dealer.status === 'pending';

  return (
    <>
      {/* Back + header */}
      <div className="mb-6">
        <Link
          href="/admin/dealers"
          className="inline-flex items-center gap-1 text-sm font-medium text-neutral-4 hover:text-black transition-colors mb-4"
        >
          <ArrowLeft size={15} /> Back to dealers
        </Link>
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-3">
              <h1 className="text-2xl font-bold text-black">{dealer.businessName}</h1>
              <StatusBadge status={dealer.status} />
            </div>
            <p className="mt-1 text-sm text-neutral-4">
              Submitted {formatDate(dealer.submittedAt)}
            </p>
          </div>

          {isPending && (
            <div className="flex gap-3">
              <button
                onClick={() => setModal('reject')}
                className="rounded-lg border border-error px-5 py-2.5 text-sm font-medium text-error transition-colors hover:bg-error/5"
              >
                Reject
              </button>
              <button
                onClick={() => setModal('approve')}
                className="rounded-lg bg-success px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-success/90"
              >
                Approve
              </button>
            </div>
          )}
        </div>
      </div>

      {error && (
        <p className="mb-4 rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">

        {/* Left col: contact + business info */}
        <div className="lg:col-span-2 space-y-5">

          {/* Contact info */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Contact Information
            </h2>
            <div className="space-y-3">
              <Row icon={<User size={15} />} label="Name" value={dealer.userName} />
              <Row icon={<Mail size={15} />} label="Email" value={dealer.userEmail} />
              <Row icon={<Phone size={15} />} label="Phone" value={dealer.userPhone ?? '—'} />
            </div>
          </div>

          {/* Business info */}
          <div className="rounded-xl border border-neutral-8 bg-white p-5">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Business Information
            </h2>
            <div className="space-y-3">
              <Row icon={<Building2 size={15} />} label="Business name" value={dealer.businessName} />
              <Row icon={<MapPin size={15} />} label="Address" value={dealer.addressFormatted} />
              <Row icon={<MapPin size={15} />} label="City" value={dealer.businessCity} />
            </div>
          </div>
        </div>

        {/* Right col: documents */}
        <div className="rounded-xl border border-neutral-8 bg-white p-5 h-fit">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
            Verification Documents
          </h2>

          {dealer.verificationDocuments.length === 0 && (
            <p className="text-sm text-neutral-5">No documents uploaded.</p>
          )}

          <div className="space-y-4">
            {dealer.verificationDocuments.map((url, i) => (
              <div key={i}>
                {isPdf(url) ? (
                  <div className="rounded-lg border border-neutral-8 p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-2 min-w-0">
                      <FileText size={16} className="shrink-0 text-primary" />
                      <span className="text-sm text-neutral-2 truncate">
                        Document {i + 1}.pdf
                      </span>
                    </div>
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="shrink-0 text-primary hover:text-primary/80 transition-colors"
                      aria-label="Download PDF"
                    >
                      <Download size={15} />
                    </a>
                  </div>
                ) : (
                  <div className="rounded-lg border border-neutral-8 overflow-hidden">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={url}
                      alt={`Document ${i + 1}`}
                      className="w-full object-cover"
                    />
                    <div className="flex items-center justify-between px-3 py-2 border-t border-neutral-8">
                      <span className="text-xs text-neutral-4">Document {i + 1}</span>
                      <a
                        href={url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-primary hover:text-primary/80 transition-colors"
                        aria-label="Open full size"
                      >
                        <Download size={14} />
                      </a>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>

      <ConfirmModal
        open={modal !== null}
        variant={modal ?? 'approve'}
        businessName={dealer.businessName}
        loading={submitting}
        onConfirm={handleDecision}
        onCancel={() => setModal(null)}
      />
    </>
  );
}

function Row({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex items-start gap-3">
      <span className="mt-0.5 shrink-0 text-neutral-4">{icon}</span>
      <div className="min-w-0">
        <p className="text-[11px] font-medium uppercase tracking-wider text-neutral-5">{label}</p>
        <p className="text-sm text-black break-words">{value}</p>
      </div>
    </div>
  );
}
