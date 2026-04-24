"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { registerDealerApplication } from '../actions';

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="flex justify-between">
    <span className="text-neutral-4">{label}</span>
    <span className="max-w-[55%] break-all text-right font-medium text-black">{value}</span>
  </div>
);

interface Props {
  fullName: string;
  businessName: string;
  email: string;
  phone: string;
  password: string;
  city: string;
  businessAddress: string;
  addressPlaceId: string;
  addressLatitude: string;
  addressLongitude: string;
  documents: File[];
}

export default function DealerReviewStep({
  fullName,
  businessName,
  email,
  phone,
  password,
  city,
  businessAddress,
  addressPlaceId,
  addressLatitude,
  addressLongitude,
  documents,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setLoading(true);
    setError('');

    const formData = new FormData();
    formData.append('fullName', fullName);
    formData.append('businessName', businessName);
    formData.append('email', email);
    formData.append('phone', phone);
    formData.append('password', password);
    formData.append('city', city);
    formData.append('addressFormatted', businessAddress);
    formData.append('addressPlaceId', addressPlaceId);
    formData.append('addressLatitude', addressLatitude);
    formData.append('addressLongitude', addressLongitude);
    for (const file of documents) formData.append('documents', file);

    const result = await registerDealerApplication(formData);

    if (!result.success) {
      setError(result.error);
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
          <Row label="Password" value={'•'.repeat(Math.min(password.length, 10))} />
          <div className="border-t border-neutral-7 pt-2.5 mt-1">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-neutral-5">
              Business
            </span>
          </div>
          <Row label="Business name" value={businessName} />
          <Row label="Address" value={businessAddress} />
          <Row label="City" value={city} />
          <Row label="Documents" value={`${documents.length} uploaded`} />
        </div>
      </div>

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
        {loading ? 'Submitting application...' : 'Submit Application'}
      </button>
    </div>
  );
}
