"use client";

import { useState, useCallback, useRef } from "react";
import { useRouter } from "next/navigation";
import api from "@/lib/api";
import { ArrowLeft, Loader2, X } from "lucide-react";
import { recogniseWatch } from "@/lib/watch-recognition";
import Step1Photos from "./steps/Step1Photos";
import Step2Details from "./steps/Step2Details";
import Step3Condition from "./steps/Step3Condition";
import Step4Valuation from "./steps/Step4Valuation";
import Step5Auction from "./steps/Step5Auction";
import LaunchCelebration from "./steps/LaunchCelebration";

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
    title: "Create Auction",
    desc: "Set auction dates and review your listing summary.",
  },
];

export interface ListingFormData {
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  accessories: { box: boolean; papers: boolean };
  description: string;
  aiValuationMin: number;
  aiValuationMax: number;
  duration: string;
  customDays: number;
  fulfilment: { ship: boolean; meetup: boolean };
  dealerRadiusMiles: number | null;
}

const INITIAL_FORM: ListingFormData = {
  brand: "",
  model: "",
  reference: "",
  serial: "",
  year: "",
  condition: "Excellent",
  accessories: { box: true, papers: true },
  description: "",
  aiValuationMin: 0,
  aiValuationMax: 0,
  duration: "3d",
  customDays: 5,
  fulfilment: { ship: true, meetup: false },
  dealerRadiusMiles: 500,
};

export default function ListingFlow() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<ListingFormData>(INITIAL_FORM);
  const [photos, setPhotos] = useState<string[]>([]); // object URLs from step 1
  const [photoFiles, setPhotoFiles] = useState<File[]>([]); // raw files for AI
  const [step5Touched, setStep5Touched] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);
  const [aiConfidence, setAiConfidence] = useState<"high" | "medium" | "low" | "">("");
  const [launched, setLaunched] = useState(false);
  const [launchError, setLaunchError] = useState(false);
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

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
  const hasValidCustomDays =
    formData.duration !== "custom" || formData.customDays >= 1;

  const isStepValid = () => {
    if (step === 1) return photos.length > 0;
    if (step === 2) return isStep2Valid;
    if (step === 5) return hasFulfilment && hasValidCustomDays;
    return true;
  };

  const handleNext = async () => {
    if (!isStepValid()) {
      if (step === 5) setStep5Touched(true);
      return;
    }
    if (step === 1) {
      // Run AI recognition before advancing; fall back to empty fields on error
      setActionLoading(true);
      try {
        const result = await recogniseWatch(photoFiles);
        setAiConfidence((result.confidence as "high" | "medium" | "low") || "low");
        updateForm({ ...result });
      } catch {
        // AI failed — user fills manually in step 2
      } finally {
        setActionLoading(false);
      }
      setStep(2);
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
        form.append("duration", formData.duration);
        form.append("customDays", String(formData.customDays));
        // Nested objects as bracket notation (parsed by Express qs)
        form.append("accessories[box]", String(formData.accessories.box));
        form.append("accessories[papers]", String(formData.accessories.papers));
        form.append("fulfilment[ship]", String(formData.fulfilment.ship));
        form.append("fulfilment[meetup]", String(formData.fulfilment.meetup));
        if (formData.dealerRadiusMiles !== null) {
          form.append("dealerRadiusMiles", String(formData.dealerRadiusMiles));
        }
        // Actual File objects (not object URLs)
        photoFiles.forEach((f) => form.append("photos", f));

        await api.post("/auctions", form);

        setLaunchError(false);
        setLaunched(true);
      } catch (err) {
        console.error("[ListingFlow] auction creation failed:", err);
        if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
        setLaunchError(true);
        errorTimerRef.current = setTimeout(() => setLaunchError(false), 5000);
      } finally {
        setActionLoading(false);
      }
    }
  };

  const handleBack = () => {
    if (step === 1) router.push("/seller/dashboard");
    else setStep((s) => s - 1);
  };

  const nextLabel =
    step === 5 ? "Launch Auction" : step === 1 ? "Next" : "Confirm & Continue";

  const watchName = `${formData.brand} ${formData.model}`.trim();

  return (
    // listing-flow: multi-step new listing wizard
    <div className="listing-flow">
      {/* listing-flow__error-toast */}
      {launchError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-error text-white text-sm font-semibold px-5 py-3 rounded-xl shadow-lg animate-in fade-in slide-in-from-top-2 duration-300">
          <span>Something went wrong. Please try again.</span>
          <button type="button" onClick={() => setLaunchError(false)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* listing-flow__launch-celebration: full-screen overlay on success */}
      {launched && (
        <LaunchCelebration
          watchName={watchName}
          onDone={() => router.push("/seller/dashboard")}
        />
      )}

      {/* listing-flow__header: step title + counter */}
      <div className="listing-flow__header flex flex-col md:flex-row md:items-start justify-between mb-6 gap-3">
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
        <span className="listing-flow__step-counter text-sm font-semibold text-neutral-5 pl-9 md:pl-0">
          STEP {String(step).padStart(2, "0")}/05
        </span>
      </div>

      {/* listing-flow__progress-bar */}
      <div className="listing-flow__progress-bar w-full h-1.5 bg-neutral-8 rounded-full mb-8 md:mb-10">
        <div
          className="listing-flow__progress-bar__fill h-full bg-primary rounded-full transition-all duration-300"
          style={{ width: `${(step / 5) * 100}%` }}
        />
      </div>

      {/* listing-flow__step-content */}
      <div className="listing-flow__step-content mb-8 md:mb-12">
        {step === 1 && (
          <Step1Photos
            onPhotosChange={(urls, files) => {
              setPhotos(urls);
              setPhotoFiles(files);
            }}
          />
        )}
        {step === 2 && (
          <Step2Details formData={formData} updateForm={updateForm} aiConfidence={aiConfidence} />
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
            showCustomDaysError={step5Touched}
            firstPhoto={photos[0]}
          />
        )}
      </div>

      {/* listing-flow__actions: back + next buttons */}
      <div className="listing-flow__actions flex flex-col items-stretch md:items-end gap-2">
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
            className="listing-flow__next-btn w-full sm:w-auto px-6 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
          >
            {actionLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            {actionLoading
              ? step === 1
                ? "Analysing..."
                : "Launching..."
              : nextLabel}
          </button>
        </div>

        {step === 5 && (
          <p className="text-xs text-neutral-5 text-center md:text-right">
            Your auction will start immediately after launching.
          </p>
        )}
      </div>
    </div>
  );
}
