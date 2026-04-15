"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { registerUser } from "../actions";

interface Props {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  postalCode: string;
  postalArea: string;
}

const Row = ({ label, value }: { label: string; value: string }) => (
  <div className="confirmation-step__row flex justify-between py-2 border-b border-neutral-8 last:border-0">
    <span className="text-sm text-neutral-4">{label}</span>
    <span className="text-sm font-medium text-black text-right max-w-[60%]">{value}</span>
  </div>
);

export default function ConfirmationStep({
  fullName,
  email,
  phone,
  password,
  postalCode,
  postalArea,
}: Props) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async () => {
    setLoading(true);
    setError("");

    const result = await registerUser({
      name: fullName,
      email,
      password,
      role: "seller",
      phone,
      postalCode,
      postalArea,
    });

    if (!result.success) {
      setError(result.error);
      setLoading(false);
      return;
    }

    router.push("/seller/dashboard");
  };

  return (
    // confirmation-step: read-only summary before final submit
    <div className="confirmation-step space-y-4">

      {/* confirmation-step__summary-card */}
      <div className="confirmation-step__summary-card rounded-xl border border-neutral-7 bg-neutral-9 p-5">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-widest text-neutral-5">
          Review your details
        </h3>
        <div className="confirmation-step__rows">
          <Row label="Account type" value="Individual Seller" />
          <Row label="Full name" value={fullName} />
          <Row label="Email" value={email} />
          <Row label="Phone" value={phone} />
          <Row label="Password" value={"•".repeat(Math.min(password.length, 10))} />
          <Row label="Postal code" value={postalCode + (postalArea ? ` — ${postalArea}` : "")} />
        </div>
      </div>

      {/* confirmation-step__error */}
      {error && (
        <p className="confirmation-step__error rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {error}
        </p>
      )}

      {/* confirmation-step__submit-btn */}
      <button
        onClick={handleSubmit}
        disabled={loading}
        className="confirmation-step__submit-btn w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
      >
        {loading ? "Creating account…" : "Complete Registration"}
      </button>

    </div>
  );
}
