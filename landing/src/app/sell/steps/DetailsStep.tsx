"use client";

import { useState } from "react";
import type { FunnelFormData } from "../types";

const FIELDS: { label: string; key: keyof FunnelFormData; required?: boolean }[] = [
  { label: "Brand", key: "brand", required: true },
  { label: "Model", key: "model", required: true },
  { label: "Reference Number", key: "reference" },
  { label: "Serial Number", key: "serial" },
  { label: "Year", key: "year" },
];

interface Props {
  photoPreview: string;
  formData: FunnelFormData;
  updateForm: (updates: Partial<FunnelFormData>) => void;
  onReplacePhoto: () => void;
}

// State is decided by which fields the analysis actually returned populated —
// not by the AI's own confidence score, per the ticket's explicit correction.
function detectionState(formData: FunnelFormData): "detected" | "partial" | "none" {
  const hasBrand = formData.brand.trim() !== "";
  const hasModel = formData.model.trim() !== "";
  if (hasBrand && hasModel) return "detected";
  if (hasBrand || hasModel) return "partial";
  return "none";
}

const CHIP_LABEL: Record<ReturnType<typeof detectionState>, (f: FunnelFormData) => string> = {
  detected: (f) => `Detected · ${f.brand} ${f.model}`.trim(),
  partial: (f) => `${f.brand || f.model} · rest unknown`,
  none: () => "Not identified",
};

export default function DetailsStep({
  photoPreview,
  formData,
  updateForm,
  onReplacePhoto,
}: Props) {
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const touch = (key: string) => setTouched((prev) => ({ ...prev, [key]: true }));

  const state = detectionState(formData);
  const errors: Record<string, string> = {};
  if (touched.brand && !formData.brand.trim()) errors.brand = "Brand is required";
  if (touched.model && !formData.model.trim()) errors.model = "Model is required";
  if (touched.year && formData.year && !/^\d{4}s?$/.test(formData.year))
    errors.year = "Year must be a 4-digit number or decade (e.g. 2015 or 1970s)";

  const heading =
    state === "detected"
      ? "Is this your watch?"
      : state === "partial"
        ? "We got some of it"
        : "We couldn't identify this one";
  const sub =
    state === "detected"
      ? "We identified it from your photo. Correct anything that's wrong."
      : state === "partial"
        ? "Fill in what's missing and correct anything we've got wrong."
        : "It happens — usually the angle or the lighting. Enter the details yourself and carry on.";

  return (
    <div className="details-step">
      <div className="grid grid-cols-1 md:grid-cols-[minmax(0,300px)_1fr] gap-8 items-start">
        <div>
          <div className="relative rounded-xl overflow-hidden border border-white/[0.08] bg-[color-mix(in_oklch,var(--color-black)_86%,white)] light:border-neutral-7 light:bg-neutral-9 aspect-[4/3.4]">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={photoPreview} alt="Your watch" className="w-full h-full object-cover" />
            <span className="absolute left-3 bottom-3 inline-flex items-center gap-2 bg-black/70 text-white text-xs font-semibold px-3 py-1.5 rounded-full">
              <span
                className={`w-1.5 h-1.5 rounded-full ${state === "none" ? "bg-neutral-5" : "bg-success"}`}
              />
              {CHIP_LABEL[state](formData)}
            </span>
          </div>
          <button
            type="button"
            onClick={onReplacePhoto}
            className="mt-3 text-sm font-semibold text-primary hover:text-primary-hover"
          >
            Try another photo
          </button>
        </div>

        <div>
          <h2 className="text-xl md:text-2xl font-semibold text-white light:text-[#12203c] mb-1.5">{heading}</h2>
          <p className="text-sm text-neutral-6 light:text-[#54627e] mb-6">{sub}</p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4">
            {FIELDS.map((f) => (
              <div key={f.key}>
                <label className="text-xs font-semibold text-neutral-6 light:text-[#54627e] uppercase tracking-wide mb-1.5 block">
                  {f.label}
                  {f.required && <span className="text-error">*</span>}
                </label>
                <input
                  type="text"
                  value={(formData[f.key] as string) || ""}
                  onChange={(e) => updateForm({ [f.key]: e.target.value })}
                  onBlur={() => touch(f.key)}
                  className={`w-full bg-[color-mix(in_oklch,var(--color-black)_86%,white)] light:bg-white border rounded-lg px-4 py-3 text-sm font-medium text-white light:text-black focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary transition-colors ${
                    errors[f.key] ? "border-error" : "border-white/[0.11] light:border-neutral-7"
                  }`}
                />
                {errors[f.key] && <p className="text-xs text-error mt-1">{errors[f.key]}</p>}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
