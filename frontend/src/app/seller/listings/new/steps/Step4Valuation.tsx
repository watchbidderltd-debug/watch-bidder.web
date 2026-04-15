"use client";

import { CheckCircle } from "lucide-react";
import type { ListingFormData } from "../ListingFlow";

interface Props {
  formData: ListingFormData;
}

export default function Step4Valuation({ formData }: Props) {
  const {
    aiValuationMin: min,
    aiValuationMax: max,
    brand,
    model,
    reference,
    condition,
    accessories,
  } = formData;

  const accStr =
    accessories.box && accessories.papers
      ? "original box and papers"
      : accessories.box
        ? "original box"
        : accessories.papers
          ? "original papers"
          : "no accessories";

  const points = [
    `Recent market sales of similar ${brand} ${model} ${reference} models`,
    `${condition} condition rating with ${accStr}`,
    "Current demand trends for this reference",
  ];

  return (
    // step4-valuation: AI estimated value range and rationale
    <div className="step4-valuation flex flex-col items-center text-center">
      {/* step4-valuation__range */}
      {min > 0 && max > 0 ? (
        <>
          <p className="step4-valuation__range text-[32px] md:text-[48px] font-semibold text-black leading-tight mb-2">
            £{min.toLocaleString()} — £{max.toLocaleString()}
          </p>
          <p className="mb-8 md:mb-10 text-sm md:text-base text-neutral-4">
            Estimated Value Range
          </p>
        </>
      ) : (
        <p className="mb-8 md:mb-10 text-sm md:text-base text-neutral-4">
          We could not make a price estimate for this watch.
        </p>
      )}

      {/* step4-valuation__reasoning */}
      <div className="step4-valuation__reasoning text-left max-w-[480px] w-full">
        <p className="text-sm font-semibold text-black mb-4">
          How this estimate was calculated:
        </p>
        <div className="flex flex-col gap-3">
          {points.map((point, i) => (
            <div key={i} className="flex items-start gap-3">
              <CheckCircle className="w-5 h-5 text-success flex-shrink-0 mt-0.5" />
              <p className="text-sm text-neutral-3">{point}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
