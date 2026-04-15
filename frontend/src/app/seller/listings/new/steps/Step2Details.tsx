"use client";

import { useState } from "react";
import { Sparkles } from "lucide-react";
import type { ListingFormData } from "../ListingFlow";

const FIELDS: { label: string; key: keyof ListingFormData; required?: boolean }[] = [
  { label: "Brand", key: "brand", required: true },
  { label: "Model", key: "model", required: true },
  { label: "Reference Number", key: "reference" },
  { label: "Serial Number", key: "serial" },
  { label: "Year", key: "year" },
];

interface Props {
  formData: ListingFormData;
  updateForm: (updates: Partial<ListingFormData>) => void;
}

export default function Step2Details({ formData, updateForm }: Props) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const touch = (key: string) =>
    setTouched((prev) => ({ ...prev, [key]: true }));

  const errors: Record<string, string> = {};
  if (touched.brand && !formData.brand.trim()) errors.brand = "Brand is required";
  if (touched.model && !formData.model.trim()) errors.model = "Model is required";
  if (touched.year && formData.year && !/^\d{4}$/.test(formData.year))
    errors.year = "Year must be a 4-digit number";

  return (
    // step2-details: watch recognition results + editable fields
    <div className="step2-details">

      {/* step2-details__confidence-banner */}
      <div className="step2-details__confidence-banner flex items-center gap-3 bg-primary/10 border border-primary/30 rounded-xl px-4 md:px-5 py-3 md:py-4 mb-6 md:mb-8">
        <Sparkles className="w-5 h-5 text-primary flex-shrink-0" />
        <div>
          <p className="text-sm font-semibold text-primary">High confidence match</p>
          <p className="text-xs md:text-sm text-neutral-3">
            Our system detected your watch details with 95% confidence
          </p>
        </div>
      </div>

      {/* step2-details__fields */}
      <div className="step2-details__fields grid grid-cols-1 md:grid-cols-2 gap-x-8 gap-y-5">
        {FIELDS.map((f) => (
          <div key={f.key} className={`step2-details__field step2-details__field--${f.key}`}>
            <label className="text-xs font-semibold text-neutral-5 uppercase tracking-wide mb-1.5 block">
              {f.label}
              {f.required && <span className="text-error">*</span>}
            </label>
            <input
              type="text"
              value={(formData[f.key] as string) || ""}
              onChange={(e) => updateForm({ [f.key]: e.target.value })}
              onBlur={() => touch(f.key)}
              className={`w-full bg-white border rounded-lg px-4 py-3 text-sm font-medium text-black focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors ${
                errors[f.key] ? "border-error" : "border-neutral-7"
              }`}
            />
            {errors[f.key] && (
              <p className="text-xs text-error mt-1">{errors[f.key]}</p>
            )}
          </div>
        ))}
      </div>

    </div>
  );
}
