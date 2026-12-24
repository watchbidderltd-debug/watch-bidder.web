"use client";

import { useState, useCallback, useRef, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import api from "@/lib/api";
import { ArrowLeft, Loader2, X, RotateCcw } from "lucide-react";
import { recogniseWatch, valuateWatch } from "@/lib/watch-recognition";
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
  expectedPrice: number | null; // optional seller guide price (null = blank)
  duration: string;
  customHours: number;
  fulfilment: { ship: boolean; meetup: boolean };
  dealerRadiusMiles: number | null;
}

export const INITIAL_FORM: ListingFormData = {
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

export default function ListingFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const relistFrom = searchParams.get("relistFrom");
  const handleParam = searchParams.get("handle");
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<ListingFormData>(INITIAL_FORM);
  const [photos, setPhotos] = useState<string[]>([]); // object URLs from step 1
  const [photoFiles, setPhotoFiles] = useState<File[]>([]); // raw files for AI
  // Re-list: prior-auction photo URLs, kept (and editable) in step 1.
  const [existingPhotos, setExistingPhotos] = useState<string[]>([]);
  // Seeds step 1's own preview grid with already-uploaded photos — re-list's
  // prior-auction photos, or the funnel handle's draft photo. Without this,
  // step 1 shows an empty dropzone even though `photos`/`existingPhotos`
  // (which gate "Next" and drive step 5's preview) are already populated.
  const [prefilledPhotos, setPrefilledPhotos] = useState<string[] | undefined>(
    undefined,
  );
  // Landing funnel handoff: set once GET /funnel-drafts/:handle succeeds —
  // only then does the final submit send draftHandle instead of raw files.
  const [draftHandle, setDraftHandle] = useState<string | null>(null);
  // True for the one render before the handle fetch resolves — without this,
  // the seller briefly sees the blank step-1 wizard flash before jumping to
  // step 5, which reads as "nothing happened" right after signing in.
  const [handleLoading, setHandleLoading] = useState(!!handleParam);
  const [step5Touched, setStep5Touched] = useState(false);
  // Inputs of the last valuation, so going back without changes doesn't
  // spend another AI call.
  const [valuedKey, setValuedKey] = useState<string | null>(null);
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

  // Re-list: pre-fill the wizard from a prior terminal auction.
  // Duration/customHours are intentionally left at defaults (chosen fresh).
  useEffect(() => {
    if (!relistFrom) return;
    api
      .get(`/auctions/${relistFrom}`)
      .then(({ data }) => {
        updateForm({
          brand: data.brand ?? "",
          model: data.model ?? "",
          reference: data.reference ?? "",
          serial: data.serial ?? "",
          year: data.year ?? "",
          condition: data.condition || "Excellent",
          accessories: { box: !!data.hasBox, papers: !!data.hasPapers },
          description: data.description ?? "",
          aiValuationMin: data.aiValuationMin ?? 0,
          aiValuationMax: data.aiValuationMax ?? 0,
          expectedPrice: data.expectedPrice ?? null,
          fulfilment: {
            ship: !!data.fulfilmentShip,
            meetup: !!data.fulfilmentMeetup,
          },
          dealerRadiusMiles: data.dealerRadiusMiles ?? null,
        });
        setPrefilledPhotos(data.photos ?? []);
        setExistingPhotos(data.photos ?? []);
      })
      .catch(() => {
        // Source unavailable — fall back to a blank wizard.
      });
  }, [relistFrom, updateForm]);

  // Landing funnel handoff: pre-fill from a server-side draft and jump
  // straight to auction settings. An unknown/expired/already-used handle
  // (404) falls through to the normal blank step 1 — no error page, per the
  // ticket's explicit requirement — same shape as the relistFrom fallback.
  useEffect(() => {
    if (!handleParam) return;
    api
      .get(`/funnel-drafts/${handleParam}`)
      .then(({ data }) => {
        updateForm({
          brand: data.brand ?? "",
          model: data.model ?? "",
          reference: data.reference ?? "",
          serial: data.serial ?? "",
          year: data.year ?? "",
          condition: data.condition || "Excellent",
          accessories: { box: !!data.hasBox, papers: !!data.hasPapers },
          description: data.description ?? "",
          aiValuationMin: data.aiValuationMin ?? 0,
          aiValuationMax: data.aiValuationMax ?? 0,
          // No postcode exists yet for a funnel-originated seller — default
          // to nationwide rather than INITIAL_FORM's 500, which would trip
          // the backend's "postcode required for a dealer radius" check.
          dealerRadiusMiles: null,
        });
        setPhotos(data.photos ?? []);
        setPrefilledPhotos(data.photos ?? []);
        setDraftHandle(handleParam);
        setStep(5);
      })
      .catch(() => {
        // Unknown/expired/already-used — fall back to a blank wizard.
      })
      .finally(() => setHandleLoading(false));
  }, [handleParam, updateForm]);

  const isStep2Valid =
    formData.brand.trim() !== "" &&
    formData.model.trim() !== "" &&
    (!formData.year || /^\d{4}s?$/.test(formData.year));

  const hasFulfilment = formData.fulfilment.ship || formData.fulfilment.meetup;
  const hasValidCustom =
    formData.duration !== "custom" ||
    (formData.customHours >= 1 && formData.customHours <= 24);

  const isStepValid = () => {
    if (step === 1) return photos.length + existingPhotos.length > 0;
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
      // Re-list keeps the pre-filled details — skip AI recognition so it
      // doesn't overwrite them. Only run recognition for fresh listings.
      if (!relistFrom) {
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
        // Re-list: kept prior-auction photos are copied server-side.
        if (relistFrom) {
          form.append("relistFrom", relistFrom);
          existingPhotos.forEach((u) => form.append("existingPhotos", u));
        }
        // Landing funnel handoff: the draft's photo is copied server-side —
        // no re-upload, mutually exclusive with the two photo sources above.
        if (draftHandle) {
          form.append("draftHandle", draftHandle);
        }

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

  // Abandon the re-list prefill and start a blank listing from scratch.
  const handleStartFresh = () => {
    setFormData(INITIAL_FORM);
    setPhotos([]);
    setPhotoFiles([]);
    setExistingPhotos([]);
    setPrefilledPhotos(undefined);
    setAiConfidence("");
    setValuedKey(null);
    setStep5Touched(false);
    setStep(1);
    router.replace("/seller/listings/new");
  };

  // A funnel arrival only ever shows step 5 — its first four steps were
  // completed on the landing page, so there's nothing to step back into.
  const fromFunnel = Boolean(draftHandle);

  const handleBack = () => {
    if (step === 1 || fromFunnel) router.push("/seller/dashboard");
    else setStep((s) => s - 1);
  };

  const nextLabel =
    step === 5 ? "Launch Auction" : step === 1 ? "Next" : "Confirm & Continue";

  const watchName = `${formData.brand} ${formData.model}`.trim();

  if (handleLoading) {
    return (
      <div className="listing-flow flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="w-6 h-6 text-primary animate-spin" />
        <p className="text-sm text-neutral-4">Loading your listing…</p>
      </div>
    );
  }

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

      {/* listing-flow__relist-banner: signals pre-filled re-list mode */}
      {relistFrom && (
        <div className="flex flex-col sm:flex-row sm:items-center gap-3 bg-primary/5 border border-primary/20 rounded-xl px-4 py-3 mb-6">
          <div className="flex items-start gap-3 flex-1">
            <RotateCcw className="w-4 h-4 text-primary shrink-0 mt-0.5" />
            <p className="text-sm text-neutral-3">
              <span className="font-semibold text-black">Re-listing</span> from a
              previous auction — details and photos are pre-filled. Review them
              and choose a fresh auction duration before launching.
            </p>
          </div>
          <button
            type="button"
            onClick={handleStartFresh}
            className="shrink-0 text-sm font-semibold text-primary hover:text-primary/80 transition-colors whitespace-nowrap self-start sm:self-auto"
          >
            List a new watch instead
          </button>
        </div>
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
          {fromFunnel ? "STEP 01/01" : `STEP ${String(step).padStart(2, "0")}/05`}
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
            key={prefilledPhotos ? "prefilled" : "fresh"}
            initialExisting={prefilledPhotos ? existingPhotos : undefined}
            // photos[i] is the object URL of photoFiles[i] — both come from
            // Step1Photos' report() over the same list, in the same order.
            // The funnel handoff sets photos without files; those never
            // return to step 1, and are skipped here rather than crash it.
            initialNew={photos.flatMap((url, i) =>
              photoFiles[i] ? [{ url, file: photoFiles[i] }] : [],
            )}
            onPhotosChange={(urls, files, existingUrls) => {
              setPhotos(urls);
              setPhotoFiles(files);
              setExistingPhotos(existingUrls);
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
            showCustomError={step5Touched}
            firstPhoto={existingPhotos[0] ?? photos[0]}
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
                : step === 3
                  ? "Estimating..."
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
