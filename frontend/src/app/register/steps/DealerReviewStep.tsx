'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, ShieldCheck } from 'lucide-react';
import api from '@/lib/api';
import { finalizeRegistration } from '../actions';

const DOC_LABELS: Record<string, string> = {
  company_registration: 'Company Registration',
  business_address_proof: 'Business Address Proof',
  director_id: "Director's Personal ID",
};

interface DocMeta {
  id: string;
  documentType: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
}

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between">
    <span className="text-neutral-4">{label}</span>
    <span className="max-w-[55%] break-all text-right font-medium text-black">{value}</span>
  </div>
);

interface Props {
  fullName: string;
  email: string;
  phone: string;
  businessName: string;
  businessAddress: string;
  city: string;
}

export default function DealerReviewStep({
  fullName,
  email,
  phone,
  businessName,
  businessAddress,
  city,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [docs, setDocs] = useState<DocMeta[]>([]);

  useEffect(() => {
    void (async () => {
      try {
        const res = await api.get<DocMeta[]>('/dealer/documents');
        setDocs(res.data);
      } catch {
        // ignore
      }
    })();
  }, []);

  const handleSubmit = async () => {
    setLoading(true);
    setError('');

    const result = await finalizeRegistration();

    if (!result.success) {
      setError(result.error ?? 'Something went wrong. Please try again.');
      setLoading(false);
      return;
    }

    router.push('/register/pending-approval');
  };

  return (
    <div className="dealer-review-step space-y-4">
      <div className="rounded-xl border border-neutral-7 bg-neutral-9 p-5">
        <h3 className="mb-4 text-base font-semibold text-black">Review Your Details</h3>
        <div className="space-y-2.5 text-sm">
          <Row label="Account type" value="Professional Dealer" />
          <Row label="Name" value={fullName} />
          <Row label="Email" value={email} />
          <Row label="Phone" value={phone} />
          <div className="border-t border-neutral-7 pt-2.5 mt-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-5">
              Business
            </span>
          </div>
          <Row label="Business name" value={businessName} />
          <Row label="Address" value={businessAddress} />
          <Row label="City" value={city} />
        </div>
      </div>

      {docs.length > 0 && (
        <div className="rounded-xl border border-neutral-7 bg-neutral-9 p-5">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck size={15} className="text-neutral-4" />
            <span className="text-sm font-semibold text-black">
              Verification Documents
            </span>
            <span className="ml-auto text-xs text-neutral-5">
              {docs.length} of 3 uploaded
            </span>
          </div>
          <div className="space-y-1.5">
            {docs.map((d) => (
              <div
                key={d.id}
                className="flex items-center gap-3 rounded-lg border border-neutral-7 bg-white px-3 py-2.5"
              >
                <FileText size={16} className="shrink-0 text-primary" />
                <div className="min-w-0">
                  <p className="truncate text-sm text-neutral-2">
                    {DOC_LABELS[d.documentType] ?? d.documentType}
                  </p>
                  <p className="text-[11px] text-neutral-5 truncate">
                    {d.originalFilename} · {formatBytes(d.sizeBytes)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {error && (
        <p className="rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}

      <button
        onClick={handleSubmit}
        disabled={loading}
        className="w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {loading ? 'Completing…' : 'Submit Application'}
      </button>
    </div>
  );
}
