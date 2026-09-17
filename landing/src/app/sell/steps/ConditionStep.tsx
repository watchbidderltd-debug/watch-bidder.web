"use client";

import { Check } from "lucide-react";
import type { FunnelFormData } from "../types";

const CONDITIONS = ["Excellent", "Good", "Fair", "Poor"];
const ACCESSORY_OPTIONS = [
  { key: "box" as const, label: "Original Box" },
  { key: "papers" as const, label: "Original Papers/Warranty" },
];

interface Props {
  formData: FunnelFormData;
  updateForm: (updates: Partial<FunnelFormData>) => void;
}

export default function ConditionStep({ formData, updateForm }: Props) {
  return (
    <div className="condition-step max-w-[600px]">
      <h2 className="text-xl md:text-2xl font-semibold text-white light:text-[#12203c] mb-1.5">
        What condition is it in?
      </h2>
      <p className="text-sm text-neutral-6 light:text-[#54627e] mb-8">
        Dealers bid on the actual watch — the condition you choose is what they&apos;ll be offered.
      </p>

      <div className="mb-8">
        <h3 className="text-base font-semibold text-white light:text-[#12203c] mb-4">Condition Rating</h3>
        <div className="flex flex-wrap gap-3">
          {CONDITIONS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => updateForm({ condition: c })}
              className={`px-4 md:px-5 py-2.5 rounded-lg text-sm font-semibold border transition-colors ${
                formData.condition === c
                  ? "bg-primary text-white border-primary"
                  : "bg-[color-mix(in_oklch,var(--color-black)_86%,white)] light:bg-white text-neutral-6 light:text-neutral-3 border-white/[0.11] light:border-neutral-7 hover:border-primary/50"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      <div className="mb-8">
        <h3 className="text-base font-semibold text-white light:text-[#12203c] mb-4">Original Accessories</h3>
        <div className="flex flex-col gap-3">
          {ACCESSORY_OPTIONS.map((item) => (
            <label key={item.key} className="flex items-center gap-3 cursor-pointer">
              <div
                className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                  formData.accessories[item.key]
                    ? "bg-primary border-primary"
                    : "bg-[color-mix(in_oklch,var(--color-black)_86%,white)] light:bg-white border-white/[0.16] light:border-neutral-6"
                }`}
                onClick={() =>
                  updateForm({
                    accessories: {
                      ...formData.accessories,
                      [item.key]: !formData.accessories[item.key],
                    },
                  })
                }
              >
                {formData.accessories[item.key] && <Check className="w-3 h-3 text-white" />}
              </div>
              <span className="text-sm text-white light:text-[#12203c]">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      <div>
        <h3 className="text-base font-semibold text-white light:text-[#12203c] mb-3">
          Anything else we should know? <span className="text-neutral-6 light:text-[#54627e] font-normal">(optional)</span>
        </h3>
        <textarea
          value={formData.description}
          onChange={(e) => updateForm({ description: e.target.value })}
          placeholder="Service history, replaced parts, anything unusual…"
          className="w-full bg-[color-mix(in_oklch,var(--color-black)_86%,white)] light:bg-white border border-white/[0.11] light:border-neutral-7 rounded-lg px-4 py-3 text-sm text-white light:text-black placeholder:text-neutral-6 resize-none h-28 focus:outline-none focus:border-primary transition-colors"
        />
      </div>
    </div>
  );
}
