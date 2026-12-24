"use client";

import type { FunnelFormData } from "../types";

interface Props {
  formData: FunnelFormData;
}

export default function ValuationStep({ formData }: Props) {
  const { aiValuationMin: min, aiValuationMax: max } = formData;
  const hasEstimate = min > 0 && max > 0;

  return (
    <div className="valuation-step text-center">
      <h2 className="text-[clamp(28px,3.4vw,40px)] leading-[1.14] font-semibold text-white light:text-[#12203c]">
        {hasEstimate ? "Your watch is worth roughly" : "We couldn't put a range on this one"}
      </h2>

      <div className="mt-8 md:mt-10 rounded-[20px] border border-white/[0.11] light:border-neutral-7 bg-[color-mix(in_oklch,var(--color-black)_86%,white)] light:bg-white px-6 py-8 md:px-10 md:py-12">
        {hasEstimate ? (
          <>
            <p className="text-[11.5px] font-semibold uppercase tracking-[0.16em] text-neutral-6 light:text-[#54627e]">
              Indicative range
            </p>
            <p className="mt-3.5 text-[clamp(38px,5.4vw,58px)] leading-[1.08] font-semibold tracking-[-0.02em] bg-[linear-gradient(160deg,#5E9FFF_0%,#2984FF_55%,#1F6FDD_100%)] bg-clip-text text-transparent">
              £{min.toLocaleString()} – £{max.toLocaleString()}
            </p>
            <p className="mt-5 text-[13.5px] leading-[1.7] text-neutral-6 light:text-[#54627e] max-w-[46ch] mx-auto">
              AI estimate based on the details and condition you gave. Dealers bid on the actual watch,
              and final offers may be higher or lower.
            </p>
            <hr className="mt-6.5 border-t border-white/[0.11] light:border-[#153c78]/[0.14]" />
            <p className="mt-5 text-[13.5px] leading-[1.7] text-neutral-6 light:text-[#54627e] max-w-[46ch] mx-auto">
              This is a <strong className="text-white light:text-[#12203c] font-semibold">starting point, not an offer</strong>. To
              find out what dealers will actually pay for it, send it to auction.
            </p>
          </>
        ) : (
          <p className="text-[13.5px] leading-[1.7] text-white light:text-[#12203c] max-w-[46ch] mx-auto">
            That usually means a rarer piece — which is exactly the kind dealers compete hardest over.
            You can still send it to auction.
          </p>
        )}
      </div>
    </div>
  );
}
