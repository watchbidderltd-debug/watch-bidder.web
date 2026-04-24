"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { registerUser } from '../actions';

interface Props {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  postalCode: string;
  postalArea: string;
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="seller-review-step__row flex justify-between">
    <span className="text-neutral-4">{label}</span>
    <span className="font-medium text-black text-right max-w-[55%] break-all">{value}</span>
  </div>
);

export default function SellerReviewStep({
  fullName,
  email,
  phone,
  password,
  postalCode,
  postalArea,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleSubmit = async () => {
    setLoading(true);
    setError('');

    const result = await registerUser({
      name: fullName,
      email,
      password,
      role: 'seller',
      phone,
      postalCode,
      postalArea,
    });

    if (!result.success) {
      setError(result.error);
      setLoading(false);
      return;
    }

    router.push('/seller/dashboard');
  };

  return (
    // seller-review-step: read-only summary before final submit
    <div className="seller-review-step space-y-4">

      {/* seller-review-step__summary-card */}
      <div className="seller-review-step__summary-card rounded-xl border border-neutral-7 bg-neutral-9 p-5">
        <h3 className="mb-4 text-base font-semibold text-black">Review Your Details</h3>
        <div className="seller-review-step__rows space-y-2.5 text-sm">
          <Row label="Account type" value="Individual Seller" />
          <Row label="Name" value={fullName} />
          <Row label="Email" value={email} />
          <Row label="Phone" value={phone} />
          <Row label="Password" value={'•'.repeat(Math.min(password.length, 10))} />
          <Row label="Location" value={postalCode + (postalArea ? ` — ${postalArea}` : '')} />
        </div>
      </div>

      {/* seller-review-step__error */}
      {error && (
        <p className="seller-review-step__error rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}

      {/* seller-review-step__submit-btn */}
      <button
        onClick={handleSubmit}
        disabled={loading}
        className="seller-review-step__submit-btn w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? 'Creating account…' : 'Complete Registration'}
      </button>

    </div>
  );
}
