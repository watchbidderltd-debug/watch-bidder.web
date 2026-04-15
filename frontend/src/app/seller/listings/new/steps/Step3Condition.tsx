"use client";

import { Check } from "lucide-react";
import type { ListingFormData } from "../ListingFlow";

const CONDITIONS = ["Excellent", "Good", "Fair", "Poor"];
const ACCESSORY_OPTIONS = [
  { key: "box" as const, label: "Original Box" },
  { key: "papers" as const, label: "Original Papers/Warranty" },
];

interface Props {
  formData: ListingFormData;
  updateForm: (updates: Partial<ListingFormData>) => void;
}

export default function Step3Condition({ formData, updateForm }: Props) {
  return (
    // step3-condition: condition rating + accessories + notes
    <div className="step3-condition max-w-[600px]">

      {/* step3-condition__rating */}
      <div className="step3-condition__rating mb-8">
        <h3 className="text-base font-semibold text-black mb-4">Condition Rating</h3>
        <div className="flex flex-wrap gap-3">
          {CONDITIONS.map((c) => (
            <button
              key={c}
              onClick={() => updateForm({ condition: c })}
              className={`px-4 md:px-5 py-2.5 rounded-lg text-sm font-semibold border transition-colors ${
                formData.condition === c
                  ? "bg-primary text-white border-primary"
                  : "bg-white text-neutral-3 border-neutral-7 hover:border-neutral-5"
              }`}
            >
              {c}
            </button>
          ))}
        </div>
      </div>

      {/* step3-condition__accessories */}
      <div className="step3-condition__accessories mb-8">
        <h3 className="text-base font-semibold text-black mb-4">Original Accessories</h3>
        <div className="flex flex-col gap-3">
          {ACCESSORY_OPTIONS.map((item) => (
            <label key={item.key} className="flex items-center gap-3 cursor-pointer">
              <div
                className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                  formData.accessories[item.key]
                    ? "bg-primary border-primary"
                    : "bg-white border-neutral-6"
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
                {formData.accessories[item.key] && (
                  <Check className="w-3 h-3 text-white" />
                )}
              </div>
              <span className="text-sm text-black">{item.label}</span>
            </label>
          ))}
        </div>
      </div>

      {/* step3-condition__notes */}
      <div className="step3-condition__notes">
        <h3 className="text-base font-semibold text-black mb-3">
          Additional Notes <span className="text-neutral-5 font-normal">(Optional)</span>
        </h3>
        <textarea
          value={formData.description}
          onChange={(e) => updateForm({ description: e.target.value })}
          placeholder="Describe any scratches, service history, or other details..."
          className="w-full border border-neutral-7 rounded-lg px-4 py-3 text-sm text-black placeholder:text-neutral-5 resize-none h-28 focus:outline-none focus:border-primary transition-colors"
        />
      </div>

    </div>
  );
}
