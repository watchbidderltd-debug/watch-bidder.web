"use client";

import { useCallback, useEffect, useState } from "react";
import { Watch, Clock, Package, MapPin, Check, Loader2 } from "lucide-react";
import api from "@/lib/api";
import type { ListingFormData } from "../ListingFlow";

const DURATION_PRESETS = [
  { value: "15m", label: "15 Minutes", desc: "Lightning round for hot pieces" },
  { value: "30m", label: "30 Minutes", desc: "Quick auction, short window" },
  { value: "1h", label: "1 Hour", desc: "Balanced window for most listings" },
  { value: "6h", label: "6 Hours", desc: "Extended reach across the day" },
];

const FULFILMENT_OPTIONS = [
  {
    key: "ship" as const,
    label: "Ship by Post",
    desc: "Insured shipping via carrier",
    Icon: Package,
  },
  {
    key: "meetup" as const,
    label: "Meet in Person",
    desc: "Arrange a local meetup with the buyer",
    Icon: MapPin,
  },
];

interface Props {
  formData: ListingFormData;
  updateForm: (updates: Partial<ListingFormData>) => void;
  showFulfilmentError: boolean;
  showCustomError: boolean;
  firstPhoto?: string;
}

export default function Step5Auction({
  formData,
  updateForm,
  showFulfilmentError,
  showCustomError,
  firstPhoto,
}: Props) {
  const {
    duration,
    customHours,
    fulfilment,
    dealerRadiusMiles,
    expectedPrice,
    brand,
    model,
    reference,
    condition,
    aiValuationMin: min,
    aiValuationMax: max,
  } = formData;

  const radiusValue = dealerRadiusMiles ?? 500;
  const radiusLabel = dealerRadiusMiles === null ? "Nationwide" : `Within ${radiusValue} miles`;

  // Live eligible-dealer count for the current radius. Recalculated on release
  // (not during drag) — see commitRadius below.
  const [reachStatus, setReachStatus] = useState<
    "loading" | "success" | "error"
  >("loading");
  const [reachCount, setReachCount] = useState(0);
  const [reachHasLocation, setReachHasLocation] = useState(true);

  const fetchReach = useCallback(async (radius: number | null) => {
    setReachStatus("loading");
    try {
      const { data } = await api.get<{ count: number; hasLocation: boolean }>(
        "/auctions/dealer-reach",
        { params: { radius: radius === null ? "nationwide" : radius } },
      );
      setReachCount(data.count);
      setReachHasLocation(data.hasLocation);
      setReachStatus("success");
    } catch {
      setReachStatus("error");
    }
  }, []);

  // Initial readout for the radius the form opens with.
  useEffect(() => {
    fetchReach(dealerRadiusMiles ?? null);
    // run once on mount — drag releases drive subsequent recalcs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Recalculate when the seller releases the slider (>=500 === nationwide).
  const commitRadius = (raw: number) => {
    fetchReach(raw >= 500 ? null : raw);
  };

  const selectedDurationLabel =
    duration === "custom"
      ? `${customHours} Hour${customHours !== 1 ? "s" : ""}`
      : (DURATION_PRESETS.find((d) => d.value === duration)?.label ?? "");

  const selectedFulfilmentLabels =
    FULFILMENT_OPTIONS.filter((f) => fulfilment[f.key])
      .map((f) => f.label)
      .join(", ") || "None selected";

  return (
    // step5-auction: duration + fulfilment + summary card
    <div className="step5-auction flex flex-col lg:flex-row gap-6 lg:gap-8">
      {/* step5-auction__form: left side controls */}
      <div className="step5-auction__form flex-1">
        {/* step5-auction__expected-price */}
        <div className="step5-auction__expected-price mb-8">
          <h3 className="text-base font-semibold text-black mb-1">
            Expected Price{" "}
            <span className="font-normal text-neutral-5">(optional)</span>
          </h3>
          <p className="text-sm text-neutral-4 mb-4">
            Share a guide price for dealers. It&apos;s non-binding — dealers can
            still bid above or below it. Leave blank to keep it hidden.
          </p>
          <div className="flex items-center gap-2 bg-white border border-neutral-7 rounded-lg px-3 py-2.5 max-w-50 transition-colors focus-within:border-primary focus-within:ring-2 focus-within:ring-primary/20">
            <span className="text-sm font-bold text-neutral-4">£</span>
            <input
              type="text"
              inputMode="numeric"
              value={expectedPrice ? expectedPrice.toLocaleString("en-GB") : ""}
              placeholder="e.g. 5,000"
              onChange={(e) => {
                const digits = e.target.value.replace(/[^0-9]/g, "");
                const num = parseInt(digits, 10);
                updateForm({
                  expectedPrice: !digits || isNaN(num) || num <= 0 ? null : num,
                });
              }}
              className="min-w-0 flex-1 bg-transparent text-sm font-semibold text-black outline-none"
            />
          </div>
        </div>

        {/* step5-auction__duration */}
        <div className="step5-auction__duration mb-8">
          <h3 className="text-base font-semibold text-black mb-2">
            Auction Duration
          </h3>
          <p className="text-sm text-neutral-4 mb-4">
            How long should dealers be able to bid on this watch?
          </p>

          {/* step5-auction__duration-presets */}
          <div className="step5-auction__duration-presets flex flex-wrap gap-2 mb-4">
            {DURATION_PRESETS.map((opt) => (
              <button
                key={opt.value}
                onClick={() => updateForm({ duration: opt.value })}
                className={`border rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                  duration === opt.value
                    ? "border-primary bg-primary text-white"
                    : "border-neutral-7 bg-white text-black hover:border-neutral-5"
                }`}
              >
                {opt.label}
              </button>
            ))}
            <button
              onClick={() => updateForm({ duration: "custom" })}
              className={`border rounded-lg px-4 py-2 text-sm font-semibold transition-colors ${
                duration === "custom"
                  ? "border-primary bg-primary text-white"
                  : "border-neutral-7 bg-white text-black hover:border-neutral-5"
              }`}
            >
              Custom
            </button>
          </div>

          {/* step5-auction__custom-hours */}
          {duration === "custom" && (
            <div className="step5-auction__custom-hours flex items-center gap-3 mb-4">
              <Clock className="w-4 h-4 text-primary flex-shrink-0" />
              <input
                type="number"
                min="1"
                max="24"
                value={customHours === 0 ? "" : customHours}
                placeholder="1"
                onChange={(e) =>
                  updateForm({
                    customHours: parseInt(e.target.value) || 0,
                    duration: "custom",
                  })
                }
                onBlur={(e) =>
                  updateForm({
                    customHours: Math.min(
                      24,
                      Math.max(1, parseInt(e.target.value) || 1),
                    ),
                    duration: "custom",
                  })
                }
                className="w-20 border border-neutral-7 rounded-lg px-3 py-2 text-sm font-bold text-black text-center bg-white focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              />
              <span className="text-sm text-neutral-4">hours</span>
            </div>
          )}

          <p className="text-xs text-neutral-5">
            {duration === "custom"
              ? `Your auction will run for ${customHours} hour${customHours !== 1 ? "s" : ""}.`
              : (DURATION_PRESETS.find((d) => d.value === duration)?.desc ??
                "")}
          </p>
          {showCustomError &&
            duration === "custom" &&
            (customHours < 1 || customHours > 24) && (
              <p className="text-xs text-error mt-2">
                Please enter a number of hours between 1 and 24
              </p>
            )}
        </div>

        {/* step5-auction__fulfilment */}
        <div className="step5-auction__fulfilment mb-8">
          <h3 className="text-base font-semibold text-black mb-4">
            How will you deliver the watch?
          </h3>
          <div className="flex flex-col gap-3">
            {FULFILMENT_OPTIONS.map((opt) => {
              const selected = fulfilment[opt.key];
              return (
                <button
                  key={opt.key}
                  onClick={() =>
                    updateForm({
                      fulfilment: {
                        ...fulfilment,
                        [opt.key]: !fulfilment[opt.key],
                      },
                    })
                  }
                  className={`step5-auction__fulfilment-option flex items-center gap-4 border rounded-xl px-4 md:px-5 py-3 md:py-4 text-left transition-colors ${
                    selected
                      ? "border-primary bg-primary/5"
                      : "border-neutral-7 bg-white hover:border-neutral-5"
                  }`}
                >
                  <div
                    className={`w-10 h-10 rounded-full flex items-center justify-center shrink-0 ${
                      selected
                        ? "bg-primary text-white"
                        : "bg-neutral-9 text-neutral-4"
                    }`}
                  >
                    <opt.Icon className="w-5 h-5" />
                  </div>
                  <div className="flex-1">
                    <p
                      className={`text-sm font-semibold ${selected ? "text-primary" : "text-black"}`}
                    >
                      {opt.label}
                    </p>
                    <p className="text-xs text-neutral-4 mt-0.5">{opt.desc}</p>
                  </div>
                  <div
                    className={`w-5 h-5 rounded border-2 flex items-center justify-center transition-colors ${
                      selected
                        ? "bg-primary border-primary"
                        : "bg-white border-neutral-6"
                    }`}
                  >
                    {selected && <Check className="w-3 h-3 text-white" />}
                  </div>
                </button>
              );
            })}
          </div>
          {showFulfilmentError && !fulfilment.ship && !fulfilment.meetup && (
            <p className="text-xs text-error mt-2">
              Please select at least one delivery method
            </p>
          )}
        </div>

        {/* step5-auction__radius */}
        <div className="step5-auction__radius mb-8">
          <h3 className="text-base font-semibold text-black mb-1">
            Dealer Reach
          </h3>
          <p className="text-sm text-neutral-4 mb-4">
            Limit bids to dealers within a certain radius, or allow nationwide.
          </p>

          <div className="flex items-center gap-3 bg-white border border-neutral-8 rounded-lg px-4 py-2.5 max-w-xs">
            <MapPin className="w-4 h-4 text-primary shrink-0" />
            <div className="flex flex-col gap-1 flex-1 py-1">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-neutral-4">Radius</span>
                <span className="text-xs font-bold text-primary whitespace-nowrap">
                  {radiusLabel}
                </span>
              </div>
              <input
                type="range"
                min={5}
                max={500}
                step={5}
                value={radiusValue}
                onChange={(e) => {
                  const v = Number(e.target.value);
                  updateForm({ dealerRadiusMiles: v >= 500 ? null : v });
                }}
                onPointerUp={(e) =>
                  commitRadius(Number(e.currentTarget.value))
                }
                onKeyUp={(e) => commitRadius(Number(e.currentTarget.value))}
                className="w-full h-3 accent-primary cursor-pointer"
              />
            </div>
          </div>

          {/* step5-auction__radius-reach: live eligible-dealer count */}
          <div className="step5-auction__radius-reach mt-2 max-w-xs text-xs min-h-4">
            {reachStatus === "loading" && (
              <span className="flex items-center gap-1.5 text-neutral-5">
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                Counting dealers…
              </span>
            )}
            {reachStatus === "error" && (
              <span className="text-error">
                Couldn&apos;t load dealer count — adjust the radius to retry.
              </span>
            )}
            {reachStatus === "success" && !reachHasLocation && (
              <span className="text-neutral-5">
                Add your postcode in your profile to see dealer reach.
              </span>
            )}
            {reachStatus === "success" &&
              reachHasLocation &&
              reachCount === 0 && (
                <span className="text-error font-semibold">
                  No dealers in this range — widen your radius.
                </span>
              )}
            {reachStatus === "success" &&
              reachHasLocation &&
              reachCount > 0 && (
                <span className="text-neutral-4">
                  <span className="font-bold text-primary">
                    {reachCount.toLocaleString()}
                  </span>{" "}
                  {reachCount === 1 ? "dealer" : "dealers"}{" "}
                  {dealerRadiusMiles === null
                    ? "nationwide"
                    : `within ${radiusValue} miles`}
                </span>
              )}
          </div>
        </div>

        {/* step5-auction__terms */}
        <div className="step5-auction__terms">
          <p className="text-sm font-semibold text-black mb-3">
            By launching this auction:
          </p>
          <ul className="flex flex-col gap-2 text-sm text-neutral-4">
            {[
              "You confirm this watch is authentic and accurately described.",
              "You agree to our seller terms and conditions.",
              "The auction will be visible to all verified dealers.",
            ].map((line, i) => (
              <li key={i} className="flex items-start gap-2">
                <Check className="w-4 h-4 text-success flex-shrink-0 mt-0.5" />
                {line}
              </li>
            ))}
          </ul>
        </div>
      </div>

      {/* step5-auction__summary: sticky right card */}
      <div className="step5-auction__summary w-full lg:w-[340px] lg:flex-shrink-0 bg-white border border-neutral-7 rounded-xl p-5 md:p-6 h-fit lg:sticky lg:top-6">
        <h3 className="text-base font-semibold text-black mb-5">
          Auction Summary
        </h3>

        {/* step5-auction__summary-image */}
        <div className="step5-auction__summary-image w-full h-36 bg-neutral-8 rounded-lg overflow-hidden mb-5 flex items-center justify-center">
          {firstPhoto ? (
            <img src={firstPhoto} alt="Watch" className="w-full h-full object-contain" />
          ) : (
            <Watch className="w-10 h-10 text-neutral-5" />
          )}
        </div>

        <div className="flex flex-col gap-4 text-sm">
          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-0.5">
                Model
              </p>
              <p className="font-semibold text-black text-sm">
                {brand} {model || "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-0.5">
                Reference
              </p>
              <p className="font-semibold text-black text-sm">
                {reference || "—"}
              </p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-0.5">
                Condition
              </p>
              <p className="font-semibold text-black text-sm">{condition}</p>
            </div>
            <div>
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-0.5">
                Duration
              </p>
              <p className="font-semibold text-black text-sm">
                {selectedDurationLabel}
              </p>
            </div>
          </div>

          {min > 0 && max > 0 && (
            <div className="border-t border-neutral-8 pt-3">
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-1">
                Estimated Value
              </p>
              <p className="text-lg font-bold text-black">
                £{min.toLocaleString()} — £{max.toLocaleString()}
              </p>
            </div>
          )}

          {expectedPrice && expectedPrice > 0 && (
            <div className="border-t border-neutral-8 pt-3">
              <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-1">
                Guide Price
              </p>
              <p className="text-sm font-bold text-black">
                £{expectedPrice.toLocaleString()}
              </p>
            </div>
          )}

          <div className="border-t border-neutral-8 pt-3">
            <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-1">
              Delivery
            </p>
            <p className="font-semibold text-black text-sm">
              {selectedFulfilmentLabels}
            </p>
          </div>

          <div className="border-t border-neutral-8 pt-3">
            <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-1">
              Dealer Reach
            </p>
            <p className="font-semibold text-black text-sm">{radiusLabel}</p>
          </div>
        </div>
      </div>
    </div>
  );
}
