'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { FileText, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { finalizeRegistration } from '../actions';

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between">
    <span className="text-neutral-4">{label}</span>
    <span className="max-w-[55%] break-all text-right font-medium text-black">{value}</span>
  </div>
);

function isImage(url: string) {
  return /\.(jpe?g|png)(\?|$)/i.test(url);
}

function fileName(url: string) {
  const raw = url.split('/').pop()?.split('?')[0] ?? url;
  // strip the timestamp-uuid- prefix added by S3 service
  return raw.replace(/^\d+-[a-f0-9-]+-/i, '');
}

function DocumentItem({ url }: { url: string }) {
  if (isImage(url)) {
    return (
      <a
        href={url}
        target="_blank"
        rel="noopener noreferrer"
        className="group relative block overflow-hidden rounded-lg border border-neutral-7 bg-neutral-8"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={url}
          alt={fileName(url)}
          className="h-24 w-full object-cover transition-opacity group-hover:opacity-80"
        />
        <div className="absolute inset-0 flex items-end bg-linear-to-t from-black/40 to-transparent p-2 opacity-0 transition-opacity group-hover:opacity-100">
          <ExternalLink size={14} className="text-white" />
        </div>
      </a>
    );
  }

  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className="flex items-center gap-3 rounded-lg border border-neutral-7 bg-neutral-9 px-3 py-2.5 hover:bg-neutral-8 transition-colors"
    >
      <FileText size={18} className="shrink-0 text-neutral-4" />
      <span className="truncate text-sm text-neutral-2">{fileName(url)}</span>
      <ExternalLink size={13} className="ml-auto shrink-0 text-neutral-5" />
    </a>
  );
}

interface Props {
  fullName: string;
  email: string;
  phone: string;
  businessName: string;
  businessAddress: string;
  city: string;
  documentUrls: string[];
}

export default function DealerReviewStep({
  fullName,
  email,
  phone,
  businessName,
  businessAddress,
  city,
  documentUrls,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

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

  const images = documentUrls.filter(isImage);
  const files = documentUrls.filter((u) => !isImage(u));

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

      {/* Documents preview */}
      {documentUrls.length > 0 && (
        <div className="rounded-xl border border-neutral-7 bg-neutral-9 p-5">
          <div className="mb-3 flex items-center gap-2">
            <ImageIcon size={15} className="text-neutral-4" />
            <span className="text-sm font-semibold text-black">
              Documents
            </span>
            <span className="ml-auto text-xs text-neutral-5">
              {documentUrls.length} uploaded
            </span>
          </div>

          {images.length > 0 && (
            <div className="mb-2 grid grid-cols-3 gap-2">
              {images.map((url) => (
                <DocumentItem key={url} url={url} />
              ))}
            </div>
          )}

          {files.length > 0 && (
            <div className="space-y-1.5">
              {files.map((url) => (
                <DocumentItem key={url} url={url} />
              ))}
            </div>
          )}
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
