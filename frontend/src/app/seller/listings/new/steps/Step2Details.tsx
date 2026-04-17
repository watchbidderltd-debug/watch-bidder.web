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
  aiConfidence: "high" | "medium" | "low" | "";
}

const CONFIDENCE_CONFIG = {
  high:   { label: "High confidence match",   desc: "Our AI identified your watch with high confidence. Please verify the details below.", color: "bg-green-50 border-green-300",  text: "text-green-700" },
  medium: { label: "Medium confidence match", desc: "Our AI made a best guess — please review and correct the details below.",            color: "bg-yellow-50 border-yellow-300", text: "text-yellow-700" },
  low:    { label: "Low confidence match",    desc: "Our AI could not identify the watch clearly. Please fill in the details manually.", color: "bg-red-50 border-red-300",    text: "text-red-700" },
  "":     { label: "AI analysis complete",    desc: "Please verify the detected details below.",                                         color: "bg-primary/10 border-primary/30", text: "text-primary" },
};

export default function Step2Details({ formData, updateForm, aiConfidence }: Props) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const touch = (key: string) =>
    setTouched((prev) => ({ ...prev, [key]: true }));

  const errors: Record<string, string> = {};
  if (touched.brand && !formData.brand.trim()) errors.brand = "Brand is required";
  if (touched.model && !formData.model.trim()) errors.model = "Model is required";
  if (touched.year && formData.year && !/^\d{4}s?$/.test(formData.year))
    errors.year = "Year must be a 4-digit number or decade (e.g. 2015 or 1970s)";

  return (
    // step2-details: watch recognition results + editable fields
    <div className="step2-details">

      {/* step2-details__confidence-banner */}
      {(() => {
        const cfg = CONFIDENCE_CONFIG[aiConfidence];
        return (
          <div className={`step2-details__confidence-banner flex items-center gap-3 border rounded-xl px-4 md:px-5 py-3 md:py-4 mb-6 md:mb-8 ${cfg.color}`}>
            <Sparkles className={`w-5 h-5 shrink-0 ${cfg.text}`} />
            <div>
              <p className={`text-sm font-semibold ${cfg.text}`}>{cfg.label}</p>
              <p className="text-xs md:text-sm text-neutral-3">{cfg.desc}</p>
            </div>
          </div>
        );
      })()}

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
