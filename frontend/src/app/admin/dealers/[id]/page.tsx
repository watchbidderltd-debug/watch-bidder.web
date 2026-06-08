"use client";

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Download, Eye, FileText, MapPin, Mail, Phone, User, Building2, ShieldCheck, ShieldOff, Ban, Loader2, X, Activity } from 'lucide-react';
import api from '@/lib/api';
import StatusBadge from '@/components/admin/StatusBadge';
import ConfirmModal from '@/components/admin/ConfirmModal';
import ActivityDrawer from '@/components/admin/ActivityDrawer';

interface DealerApplication {
  id: string;
  userId: string;
  businessName: string;
  businessCity: string;
  addressFormatted: string;
  status: 'pending' | 'approved' | 'rejected';
  submittedAt: string;
  userName: string;
  userEmail: string;
  userPhone: string | null;
  subscriptionStatus: string | null;
  freeAccessEnabled: boolean;
  freeAccessNote: string | null;
  suspendedAt: string | null;
  suspensionDeadlineAt: string | null;
}

interface DealerDocument {
  id: string;
  dealerApplicationId: string;
  documentType: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

const DOC_TYPE_LABELS: Record<string, string> = {
  company_registration: 'Company Registration',
  business_address_proof: 'Business Address Proof',
  director_id: "Director's Personal ID",
  legacy: 'Legacy upload',
};

function formatDate(str: string) {
  return new Date(str).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
  });
}

function formatBytes(n: number): string {
  if (n <= 0) return '—';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function isImageContentType(ct: string) {
  return ct.startsWith('image/');
}

export default function DealerDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [dealer, setDealer] = useState<DealerApplication | null>(null);
  const [loading, setLoading] = useState(true);
  const [modal, setModal] = useState<'approve' | 'reject' | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const [freeAccessEnabled, setFreeAccessEnabled] = useState(false);
  const [freeAccessNote, setFreeAccessNote] = useState('');
  const [freeModal, setFreeModal] = useState<
    'grant-free-access' | 'revoke-free-access' | null
  >(null);
  const [freeSubmitting, setFreeSubmitting] = useState(false);
  const [noteSaving, setNoteSaving] = useState(false);
  const [freeError, setFreeError] = useState('');

  const [suspendModal, setSuspendModal] = useState<'suspend' | 'unsuspend' | null>(null);
  const [suspendSubmitting, setSuspendSubmitting] = useState(false);
  const [suspendError, setSuspendError] = useState('');
  const [isSuspended, setIsSuspended] = useState(false);

  const [activityOpen, setActivityOpen] = useState(false);

  // Documents
  const [docs, setDocs] = useState<DealerDocument[]>([]);
  const [docsLoading, setDocsLoading] = useState(true);
  const [docsError, setDocsError] = useState('');
  const [opening, setOpening] = useState<string | null>(null); // `${docId}:${mode}`
  const [lightbox, setLightbox] = useState<{ url: string; filename: string } | null>(null);

  useEffect(() => {
    api.get<DealerApplication>(`/admin/dealers/${id}`)
      .then(({ data }) => {
        setDealer(data);
        setFreeAccessEnabled(data.freeAccessEnabled);
        setFreeAccessNote(data.freeAccessNote ?? '');
        setIsSuspended(!!data.suspendedAt);
      })
      .finally(() => setLoading(false));

    api.get<DealerDocument[]>(`/admin/dealers/${id}/documents`)
      .then(({ data }) => setDocs(data))
      .catch(() => setDocsError('Failed to load documents.'))
      .finally(() => setDocsLoading(false));
  }, [id]);

  const handleDocAction = async (
    doc: DealerDocument,
    mode: 'inline' | 'download',
  ) => {
    setOpening(`${doc.id}:${mode}`);
    setDocsError('');
    try {
      const { data } = await api.get<{ url: string; expiresAt: string }>(
        `/admin/dealers/${id}/documents/${doc.id}/signed-url`,
        { params: { mode } },
      );
      if (mode === 'inline' && isImageContentType(doc.contentType)) {
        setLightbox({ url: data.url, filename: doc.originalFilename });
        return;
      }
      if (mode === 'download') {
        const a = document.createElement('a');
        a.href = data.url;
        a.download = doc.originalFilename;
        document.body.appendChild(a);
        a.click();
        a.remove();
        return;
      }
      window.open(data.url, '_blank', 'noopener,noreferrer');
    } catch {
      setDocsError('Could not generate download link. Please try again.');
    } finally {
      setOpening(null);
    }
  };

  const handleFreeAccessConfirm = async () => {
    if (!freeModal || !dealer) return;
    const enabling = freeModal === 'grant-free-access';
    setFreeSubmitting(true);
    setFreeError('');
    try {
      await api.patch(`/admin/dealers/${dealer.id}/free-access`, {
        enabled: enabling,
        note: freeAccessNote || null,
      });
      setFreeAccessEnabled(enabling);
      setFreeModal(null);
    } catch {
      setFreeError('Something went wrong. Please try again.');
    } finally {
      setFreeSubmitting(false);
    }
  };

  const handleNoteSave = async () => {
    if (!dealer) return;
    setNoteSaving(true);
    setFreeError('');
    try {
      await api.patch(`/admin/dealers/${dealer.id}/free-access`, {
        enabled: freeAccessEnabled,
        note: freeAccessNote || null,
      });
    } catch {
      setFreeError('Failed to save note.');
    } finally {
      setNoteSaving(false);
    }
  };

  const handleSuspendConfirm = async () => {
    if (!suspendModal || !dealer) return;
    setSuspendSubmitting(true);
    setSuspendError('');
    try {
      await api.post(`/admin/dealers/${dealer.id}/${suspendModal}`);
      setIsSuspended(suspendModal === 'suspend');
      setSuspendModal(null);
    } catch {
      setSuspendError('Something went wrong. Please try again.');
    } finally {
      setSuspendSubmitting(false);
    }
  };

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

          <div className="flex gap-3">
            <button
              onClick={() => setActivityOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-neutral-7 px-4 py-2.5 text-sm font-medium text-neutral-2 transition-colors hover:bg-neutral-9"
            >
              <Activity size={15} /> View Activity
            </button>
            {isPending && (
              <>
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
              </>
            )}
          </div>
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

        {/* Right col: free access + documents */}
        <div className="space-y-5">

        {/* Free access card — approved dealers only */}
        {dealer.status === 'approved' && (
          <div className="rounded-xl border border-neutral-8 bg-white p-5 h-fit">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Free Access
            </h2>

            {freeError && (
              <p className="mb-3 rounded-lg border border-error/20 bg-error/5 px-3 py-2 text-sm text-error">
                {freeError}
              </p>
            )}

            <div className="flex items-center justify-between gap-3 mb-4">
              <div>
                <p className="text-sm font-medium text-black">
                  {freeAccessEnabled ? 'Free access enabled' : 'Free access disabled'}
                </p>
                <p className="text-xs text-neutral-4 mt-0.5">
                  {freeAccessEnabled
                    ? 'Bypasses subscription paywall. Commission fees still apply.'
                    : 'Dealer must subscribe to access the dashboard.'}
                </p>
              </div>
              <button
                onClick={() =>
                  setFreeModal(
                    freeAccessEnabled ? 'revoke-free-access' : 'grant-free-access',
                  )
                }
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  freeAccessEnabled
                    ? 'border border-warning/40 text-warning hover:bg-warning/5'
                    : 'border border-violet-300 text-violet-700 hover:bg-violet-50'
                }`}
              >
                {freeAccessEnabled
                  ? <><ShieldOff size={15} /> Revoke</>
                  : <><ShieldCheck size={15} /> Grant</>
                }
              </button>
            </div>

            <div>
              <label className="text-xs font-medium uppercase tracking-wider text-neutral-5 block mb-1.5">
                Note (optional)
              </label>
              <textarea
                value={freeAccessNote}
                onChange={(e) => setFreeAccessNote(e.target.value)}
                placeholder="Reason for free access…"
                rows={2}
                className="w-full rounded-lg border border-neutral-7 px-3 py-2 text-sm text-black placeholder:text-neutral-5 focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
              />
              <button
                onClick={handleNoteSave}
                disabled={noteSaving}
                className="mt-2 rounded-lg bg-neutral-8 px-3 py-1.5 text-xs font-medium text-neutral-2 transition-colors hover:bg-neutral-7 disabled:opacity-50"
              >
                {noteSaving ? 'Saving…' : 'Save note'}
              </button>
            </div>
          </div>
        )}

        {/* Suspension — approved dealers only */}
        {dealer.status === 'approved' && (
          <div className="rounded-xl border border-neutral-8 bg-white p-5 h-fit">
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
              Account Status
            </h2>

            {suspendError && (
              <p className="mb-3 rounded-lg border border-error/20 bg-error/5 px-3 py-2 text-sm text-error">
                {suspendError}
              </p>
            )}

            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm font-medium text-black">
                  {isSuspended ? 'Account suspended' : 'Account active'}
                </p>
                <p className="text-xs text-neutral-4 mt-0.5">
                  {isSuspended
                    ? 'Sessions invalidated. All active auctions, bids, and transactions are frozen.'
                    : 'Dealer has full platform access.'}
                </p>
              </div>
              <button
                onClick={() => setSuspendModal(isSuspended ? 'unsuspend' : 'suspend')}
                className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
                  isSuspended
                    ? 'border border-success/40 text-success hover:bg-success/5'
                    : 'border border-error/40 text-error hover:bg-error/5'
                }`}
              >
                {isSuspended
                  ? <><ShieldCheck size={15} /> Lift</>
                  : <><Ban size={15} /> Suspend</>
                }
              </button>
            </div>
          </div>
        )}

        {/* Documents */}
        <div className="rounded-xl border border-neutral-8 bg-white p-5 h-fit">
          <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-neutral-5">
            Verification Documents
          </h2>

          {docsLoading && (
            <div className="flex items-center gap-2 text-sm text-neutral-5">
              <Loader2 size={14} className="animate-spin" /> Loading…
            </div>
          )}

          {!docsLoading && docs.length === 0 && (
            <p className="text-sm text-neutral-5">No documents uploaded.</p>
          )}

          {docsError && (
            <p className="mb-3 rounded-lg border border-error/20 bg-error/5 px-3 py-2 text-xs text-error">
              {docsError}
            </p>
          )}

          <div className="space-y-3">
            {docs.map((doc) => (
              <div
                key={doc.id}
                className="rounded-lg border border-neutral-8 p-3"
              >
                <div className="mb-2 flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-semibold uppercase tracking-wider text-neutral-5">
                      {DOC_TYPE_LABELS[doc.documentType] ?? doc.documentType}
                    </p>
                    <div className="mt-1 flex items-center gap-2 min-w-0">
                      <FileText size={14} className="shrink-0 text-primary" />
                      <p className="truncate text-sm text-neutral-2">
                        {doc.originalFilename}
                      </p>
                    </div>
                    <p className="mt-1 text-[11px] text-neutral-5">
                      {formatBytes(doc.sizeBytes)} · uploaded {formatDate(doc.uploadedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => { void handleDocAction(doc, 'inline'); }}
                    disabled={opening !== null}
                    className="flex items-center gap-1.5 rounded-lg border border-neutral-7 px-2.5 py-1.5 text-xs font-medium text-neutral-2 hover:bg-neutral-9 disabled:opacity-50"
                  >
                    {opening === `${doc.id}:inline` ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Eye size={13} />
                    )}
                    View
                  </button>
                  <button
                    type="button"
                    onClick={() => { void handleDocAction(doc, 'download'); }}
                    disabled={opening !== null}
                    className="flex items-center gap-1.5 rounded-lg border border-neutral-7 px-2.5 py-1.5 text-xs font-medium text-neutral-2 hover:bg-neutral-9 disabled:opacity-50"
                  >
                    {opening === `${doc.id}:download` ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Download size={13} />
                    )}
                    Download
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        </div>{/* end right col */}
      </div>{/* end grid */}

      {lightbox && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80"
          onClick={() => setLightbox(null)}
        >
          <button
            className="absolute top-4 right-4 text-white/70 hover:text-white"
            onClick={() => setLightbox(null)}
            aria-label="Close"
          >
            <X size={24} />
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={lightbox.url}
            alt={lightbox.filename}
            className="max-w-full max-h-full rounded-lg object-contain"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      <ConfirmModal
        open={modal !== null}
        variant={modal ?? 'approve'}
        businessName={dealer.businessName}
        loading={submitting}
        onConfirm={handleDecision}
        onCancel={() => setModal(null)}
      />

      <ConfirmModal
        open={freeModal !== null}
        variant={freeModal ?? 'grant-free-access'}
        businessName={dealer.businessName}
        loading={freeSubmitting}
        warning={
          freeModal === 'grant-free-access' &&
          dealer.subscriptionStatus === 'active'
            ? 'This dealer has an active Stripe subscription and will continue to be billed. Cancel it manually in Stripe if needed.'
            : undefined
        }
        onConfirm={handleFreeAccessConfirm}
        onCancel={() => setFreeModal(null)}
      />

      <ConfirmModal
        open={suspendModal !== null}
        variant={suspendModal ?? 'suspend'}
        businessName={dealer.businessName}
        loading={suspendSubmitting}
        onConfirm={handleSuspendConfirm}
        onCancel={() => { setSuspendModal(null); setSuspendError(''); }}
      />

      <ActivityDrawer
        open={activityOpen}
        onClose={() => setActivityOpen(false)}
        endpoint={`/admin/dealers/${dealer.id}/activity`}
        title="Dealer Activity"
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
