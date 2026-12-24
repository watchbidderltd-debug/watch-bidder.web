"use client";

import { useEffect, useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { ArrowLeft, CreditCard, Loader2, X } from "lucide-react";
import { recogniseWatch, valuateWatch } from "@/lib/watch-recognition";
import Step1Photos from "../../../seller/listings/new/steps/Step1Photos";
import Step2Details from "../../../seller/listings/new/steps/Step2Details";
import Step3Condition from "../../../seller/listings/new/steps/Step3Condition";
import Step4Valuation from "../../../seller/listings/new/steps/Step4Valuation";
import Step5Auction from "../../../seller/listings/new/steps/Step5Auction";
import LaunchCelebration from "../../../seller/listings/new/steps/LaunchCelebration";
import type { ListingFormData } from "../../../seller/listings/new/ListingFlow";

const STEPS = [
  {
    title: "Upload Watch Photos",
    desc: "Take or upload high-quality photos of your watch.",
  },
  {
    title: "Recognition Results",
    desc: "Review the details detected by our system.",
  },
  {
    title: "Watch Condition & Accessories",
    desc: "Provide condition and accessory information.",
  },
  {
    title: "Valuation Estimate",
    desc: "See the estimated value range for your watch.",
  },
  {
    title: "Create Dealer Auction",
    desc: "Set auction details — visible to dealers only.",
  },
];

const INITIAL_FORM: ListingFormData = {
  brand: "",
  model: "",
  reference: "",
  serial: "",
  year: "",
  // Nothing preselected — the seller must choose; it drives the valuation.
  condition: "",
  accessories: { box: false, papers: false },
  description: "",
  aiValuationMin: 0,
  aiValuationMax: 0,
  expectedPrice: null,
  duration: "1h",
  customHours: 2,
  fulfilment: { ship: true, meetup: false },
  dealerRadiusMiles: 500,
};

export default function DealerListingFlow() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<ListingFormData>(INITIAL_FORM);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [step5Touched, setStep5Touched] = useState(false);
  // Inputs of the last valuation, so going back without changes doesn't
  // spend another AI call.
  const [valuedKey, setValuedKey] = useState<string | null>(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [aiConfidence, setAiConfidence] = useState<
    "high" | "medium" | "low" | ""
  >("");
  const [launched, setLaunched] = useState(false);
  const [launchError, setLaunchError] = useState("");
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [listingFeeGbp, setListingFeeGbp] = useState<number | null>(null);
  const [originalFeeGbp, setOriginalFeeGbp] = useState<number | null>(null);
  const [activePromo, setActivePromo] = useState<{
    name: string;
    discountPercent: number;
  } | null>(null);

  useEffect(() => {
    api
      .get<{
        amountGbp: number;
        originalAmountGbp: number;
        promo: { name: string; discountPercent: number } | null;
      }>("/dealer/listings/fee")
      .then(({ data }) => {
        setListingFeeGbp(data.amountGbp);
        setOriginalFeeGbp(data.originalAmountGbp);
        setActivePromo(data.promo);
      })
      .catch(() => setListingFeeGbp(50));
  }, []);

  const updateForm = useCallback(
    (updates: Partial<ListingFormData>) =>
      setFormData((prev) => ({ ...prev, ...updates })),
    [],
  );

  const isStep2Valid =
    formData.brand.trim() !== "" &&
    formData.model.trim() !== "" &&
    (!formData.year || /^\d{4}s?$/.test(formData.year));

  const hasFulfilment = formData.fulfilment.ship || formData.fulfilment.meetup;
  const hasValidCustom =
    formData.duration !== "custom" ||
    (formData.customHours >= 1 && formData.customHours <= 24);

  const isStepValid = () => {
    if (step === 1) return photos.length > 0;
    if (step === 2) return isStep2Valid;
    if (step === 3) return formData.condition !== "";
    if (step === 5) return hasFulfilment && hasValidCustom;
    return true;
  };

  const handleNext = async () => {
    if (!isStepValid()) {
      if (step === 5) setStep5Touched(true);
      return;
    }
    if (step === 1) {
      setActionLoading(true);
      try {
        const result = await recogniseWatch(photoFiles);
        setAiConfidence((result.confidence as "high" | "medium" | "low") || "low");
        updateForm({ ...result });
      } catch {
        // AI failed — user fills manually
      } finally {
        setActionLoading(false);
      }
      setStep(2);
    } else if (step === 3) {
      // Valuation runs here, from the confirmed details plus condition, box
      // and papers — a photo alone can't show those. Only re-run when
      // something it depends on changed since the last estimate.
      const input = {
        brand: formData.brand,
        model: formData.model,
        reference: formData.reference,
        year: formData.year,
        condition: formData.condition,
        box: formData.accessories.box,
        papers: formData.accessories.papers,
      };
      const key = JSON.stringify(input);
      if (key !== valuedKey) {
        setActionLoading(true);
        updateForm(await valuateWatch(input));
        setValuedKey(key);
        setActionLoading(false);
      }
      setStep(4);
    } else if (step < 5) {
      setStep((s) => s + 1);
    } else {
      setActionLoading(true);
      try {
        const form = new FormData();
        form.append("brand", formData.brand);
        form.append("model", formData.model);
        form.append("reference", formData.reference);
        form.append("serial", formData.serial);
        form.append("year", formData.year);
        form.append("condition", formData.condition);
        form.append("description", formData.description);
        form.append("aiValuationMin", String(formData.aiValuationMin));
        form.append("aiValuationMax", String(formData.aiValuationMax));
        if (formData.expectedPrice && formData.expectedPrice > 0) {
          form.append("expectedPrice", String(formData.expectedPrice));
        }
        form.append(
          "duration",
          formData.duration === "custom"
            ? `${formData.customHours}h`
            : formData.duration,
        );
        form.append("accessories[box]", String(formData.accessories.box));
        form.append("accessories[papers]", String(formData.accessories.papers));
        form.append("fulfilment[ship]", String(formData.fulfilment.ship));
        form.append("fulfilment[meetup]", String(formData.fulfilment.meetup));
        if (formData.dealerRadiusMiles !== null) {
          form.append("dealerRadiusMiles", String(formData.dealerRadiusMiles));
        }
        photoFiles.forEach((f) => form.append("photos", f));

        await api.post("/dealer/listings", form);

        setLaunchError("");
        setLaunched(true);
      } catch (err: unknown) {
        const msg =
          (
            err as {
              response?: { data?: { message?: string | string[] } };
            }
          )?.response?.data?.message;
        const text = Array.isArray(msg) ? msg[0] : (msg ?? "Something went wrong. Please try again.");
        if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
        setLaunchError(text);
        errorTimerRef.current = setTimeout(() => setLaunchError(""), 8000);
      } finally {
        setActionLoading(false);
      }
    }
  };

  const handleBack = () => {
    if (step === 1) router.push("/dealer/dashboard");
    else setStep((s) => s - 1);
  };

  const watchName = `${formData.brand} ${formData.model}`.trim();

  return (
    <div className="listing-flow">
      {launchError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-error text-white text-sm font-semibold px-5 py-3 rounded-xl shadow-lg animate-in fade-in slide-in-from-top-2 duration-300 max-w-md">
          <span>{launchError}</span>
          <button type="button" onClick={() => setLaunchError("")}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {launched && (
        <LaunchCelebration
          watchName={watchName}
          onDone={() => router.push("/dealer/auctions?tab=mine")}
        />
      )}

      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-start justify-between mb-6 gap-3">
        <div className="flex items-start gap-3 md:gap-4">
          <button
            onClick={handleBack}
            disabled={actionLoading}
            className="mt-1 p-1 rounded hover:bg-neutral-8 disabled:opacity-30 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-black" />
          </button>
          <div>
            <h1 className="text-lg md:text-xl font-semibold text-black">
              {STEPS[step - 1].title}
            </h1>
            <p className="text-xs md:text-sm text-neutral-4 mt-0.5">
              {STEPS[step - 1].desc}
            </p>
          </div>
        </div>
        <span className="text-sm font-semibold text-neutral-5 pl-9 md:pl-0">
          STEP {String(step).padStart(2, "0")}/05
        </span>
      </div>

      {/* Progress bar */}
      <div className="w-full h-1.5 bg-neutral-8 rounded-full mb-8 md:mb-10">
        <div
          className="h-full bg-primary rounded-full transition-all duration-300"
          style={{ width: `${(step / 5) * 100}%` }}
        />
      </div>

      {/* Step content */}
      <div className="mb-8 md:mb-12">
        {step === 1 && (
          <Step1Photos
            onPhotosChange={(urls, files) => {
              setPhotos(urls);
              setPhotoFiles(files);
            }}
          />
        )}
        {step === 2 && (
          <Step2Details
            formData={formData}
            updateForm={updateForm}
            aiConfidence={aiConfidence}
          />
        )}
        {step === 3 && (
          <Step3Condition formData={formData} updateForm={updateForm} />
        )}
        {step === 4 && <Step4Valuation formData={formData} />}
        {step === 5 && (
          <Step5Auction
            formData={formData}
            updateForm={updateForm}
            showFulfilmentError={step5Touched}
            showCustomError={step5Touched}
            firstPhoto={photos[0]}
          />
        )}
      </div>

      {/* Actions */}
      <div className="flex flex-col items-stretch md:items-end gap-2">
        {/* Step 5: fee callout + buttons stacked, same width */}
        {step === 5 ? (
          <>
            <div className="flex flex-col gap-2 w-full sm:w-auto">
              {listingFeeGbp !== null && (
                <div className="flex items-center gap-3 bg-neutral-9 border border-neutral-7 rounded-lg px-4 py-2.5">
                  <CreditCard className="w-4 h-4 text-primary shrink-0" />
                  <div className="flex-1 text-sm">
                    <span className="text-neutral-4">Listing fee</span>
                    {activePromo && originalFeeGbp !== null && originalFeeGbp !== listingFeeGbp && (
                      <span className="line-through text-neutral-5 ml-2">
                        £{originalFeeGbp.toLocaleString()}
                      </span>
                    )}
                    <span className="font-bold text-black ml-1.5">
                      {listingFeeGbp === 0 ? "Free" : `£${listingFeeGbp.toLocaleString()}`}
                    </span>
                    {activePromo && (
                      <span className="ml-2 text-[11px] font-semibold text-primary">
                        {activePromo.name}
                      </span>
                    )}
                  </div>
                  <span className="text-xs text-neutral-5">charged on launch</span>
                </div>
              )}

              <div className="flex gap-3">
                <button
                  onClick={handleBack}
                  className="px-6 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors shrink-0"
                >
                  Back
                </button>
                <button
                  onClick={handleNext}
                  disabled={!isStepValid() || actionLoading}
                  className="flex-1 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
                >
                  {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
                  {actionLoading
                    ? "Processing..."
                    : listingFeeGbp === 0
                      ? "Launch for free"
                      : listingFeeGbp != null
                        ? `Pay £${listingFeeGbp.toLocaleString()} and launch`
                        : "Pay listing fee and launch"}
                </button>
              </div>
            </div>
            <p className="text-xs text-neutral-5 text-right">
              Auction visible to verified dealers only.
            </p>
          </>
        ) : (
          <div className="flex flex-col sm:flex-row gap-3 sm:justify-end">
            {step > 1 && (
              <button
                onClick={handleBack}
                className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-8 transition-colors"
              >
                Back
              </button>
            )}
            <button
              onClick={handleNext}
              disabled={!isStepValid() || actionLoading}
              className="w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
            >
              {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
              {actionLoading
                ? step === 1
                  ? "Analysing..."
                  : step === 3
                    ? "Estimating..."
                    : "Processing..."
                : step === 1
                  ? "Next"
                  : "Confirm & Continue"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
