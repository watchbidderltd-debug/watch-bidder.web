"use client";

import { useState } from "react";
import Link from "next/link";
import { Loader2 } from "lucide-react";
import UploadPhotoStep from "./steps/UploadPhotoStep";
import DetailsStep from "./steps/DetailsStep";
import ConditionStep from "./steps/ConditionStep";
import ValuationStep from "./steps/ValuationStep";
import { INITIAL_FUNNEL_FORM, type FunnelFormData } from "./types";
import { recognisePublicWatch, valuatePublicWatch } from "@/lib/watch-recognition";
import { createFunnelDraft } from "@/lib/funnel-drafts";
import { applyMarketingTheme } from "@/components/marketing/theme";

type Phase = "upload" | "details" | "condition" | "valuation";

const PHASE_STEP: Record<Phase, number> = {
  upload: 1,
  details: 2,
  condition: 3,
  valuation: 4,
};

// No entry for "upload" — it's the first phase, nothing in the funnel to go
// back to (matches the static design: step 2's back link is the only one
// that leaves the funnel; steps 3 and 4 go to the previous step).
const PREV_PHASE: Partial<Record<Phase, Phase>> = {
  details: "upload",
  condition: "details",
  valuation: "condition",
};

const APP_URL = process.env.NEXT_PUBLIC_APP_URL;

export default function SellFunnel() {
  const [phase, setPhase] = useState<Phase>("upload");
  const [formData, setFormData] = useState<FunnelFormData>(INITIAL_FUNNEL_FORM);
  const [photoFile, setPhotoFile] = useState<File | null>(null);
  const [photoPreview, setPhotoPreview] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [handoffLoading, setHandoffLoading] = useState<"register" | "signin" | null>(null);
  const [handoffError, setHandoffError] = useState("");
  const [valuating, setValuating] = useState(false);
  // Inputs of the last valuation, so going back without changes doesn't
  // spend another call against the visitor's hourly limit.
  const [valuedKey, setValuedKey] = useState<string | null>(null);

  const updateForm = (updates: Partial<FunnelFormData>) =>
    setFormData((prev) => ({ ...prev, ...updates }));

  const handlePhoto = async (file: File) => {
    setProcessing(true);
    setUploadError("");
    setPhotoFile(file);
    setPhotoPreview((prev) => {
      if (prev) URL.revokeObjectURL(prev);
      return URL.createObjectURL(file);
    });
    try {
      const result = await recognisePublicWatch(file);
      updateForm({
        brand: result.brand,
        model: result.model,
        reference: result.reference,
        serial: result.serial,
        year: result.year,
      });
      setPhase("details");
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setProcessing(false);
    }
  };

  const isDetailsValid =
    formData.brand.trim() !== "" &&
    formData.model.trim() !== "" &&
    (!formData.year || /^\d{4}s?$/.test(formData.year));

  // Valuation runs after the condition step, from the confirmed details plus
  // condition, box and papers — a photo alone can't show those.
  const getValuation = async () => {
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
      setValuating(true);
      updateForm(await valuatePublicWatch(input));
      setValuedKey(key);
      setValuating(false);
    }
    setPhase("valuation");
  };

  const sendToAuction = async (destination: "register" | "signin") => {
    if (!photoFile) return;
    setHandoffLoading(destination);
    setHandoffError("");
    try {
      const { handle } = await createFunnelDraft(photoFile, formData);
      if (destination === "register") {
        window.location.href = `${APP_URL}/register?role=seller&handle=${handle}`;
      } else {
        const next = encodeURIComponent(`/seller/listings/new?handle=${handle}`);
        window.location.href = `${APP_URL}/signin?next=${next}`;
      }
    } catch (err) {
      setHandoffLoading(null);
      setHandoffError(err instanceof Error ? err.message : "Something went wrong.");
    }
  };

  function toggleTheme() {
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    applyMarketingTheme(isLight ? "dark" : "light");
  }

  return (
    <div className="sell-funnel min-h-screen bg-black text-white light:bg-[#eaf1fb] light:text-[#12203c]">
      <div className="max-w-[1200px] mx-auto px-4 md:px-8 py-6 md:py-10">
        <div className="flex items-center justify-between mb-8 md:mb-10">
          <Link href="/for-sellers" className="text-base font-semibold text-white light:text-[#12203c]">
            Watch Bidder
          </Link>
          <div className="flex items-center gap-4">
            <span className="text-sm font-semibold text-neutral-6">
              Step {PHASE_STEP[phase]} of 4
            </span>
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Switch colour scheme"
              title="Light / dark"
              className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.11] text-white transition-colors hover:border-primary light:border-[#153c78]/[0.14] light:text-[#12203c]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4 light:hidden" fill="none" stroke="currentColor" strokeWidth="1.7">
                <circle cx="12" cy="12" r="4" />
                <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
              </svg>
              <svg viewBox="0 0 24 24" className="hidden h-4 w-4 light:block" fill="none" stroke="currentColor" strokeWidth="1.7">
                <path d="M20 13.5A8 8 0 1 1 10.5 4a6.5 6.5 0 0 0 9.5 9.5z" />
              </svg>
            </button>
            {PREV_PHASE[phase] && (
              <button
                type="button"
                onClick={() => setPhase(PREV_PHASE[phase]!)}
                className="text-sm font-semibold text-neutral-6 transition-colors hover:text-white light:hover:text-[#12203c]"
              >
                ← Back
              </button>
            )}
          </div>
        </div>

        <div className="max-w-[900px] mx-auto">
        {phase === "upload" && (
          <UploadPhotoStep onPhoto={handlePhoto} processing={processing} error={uploadError} />
        )}

        {phase === "details" && photoPreview && (
          <>
            <DetailsStep
              photoPreview={photoPreview}
              formData={formData}
              updateForm={updateForm}
              onReplacePhoto={() => setPhase("upload")}
            />
            <div className="flex justify-end mt-8">
              <button
                type="button"
                disabled={!isDetailsValid}
                onClick={() => setPhase("condition")}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Looks right — continue
              </button>
            </div>
          </>
        )}

        {phase === "condition" && (
          <>
            <ConditionStep formData={formData} updateForm={updateForm} />
            <div className="flex justify-end mt-8">
              <button
                type="button"
                disabled={!formData.condition || valuating}
                onClick={getValuation}
                className="px-6 py-2.5 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors flex items-center gap-2"
              >
                {valuating && <Loader2 className="w-4 h-4 animate-spin" />}
                {valuating ? "Estimating…" : "Get my valuation"}
              </button>
            </div>
          </>
        )}

        {phase === "valuation" && (
          <>
            <ValuationStep formData={formData} />
            <div className="flex flex-col items-center gap-4 mt-8">
              <button
                type="button"
                disabled={handoffLoading !== null}
                onClick={() => sendToAuction("register")}
                className="px-6 py-3 text-sm font-semibold text-white bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors flex items-center gap-2"
              >
                {handoffLoading === "register" && <Loader2 className="w-4 h-4 animate-spin" />}
                Send it to auction
              </button>
              <p className="text-xs text-neutral-6 light:text-[#54627e]">
                Free to list. You&apos;re never obliged to accept a bid.
              </p>
              <button
                type="button"
                disabled={handoffLoading !== null}
                onClick={() => setPhase("condition")}
                className="text-sm font-semibold text-neutral-6 hover:text-white light:hover:text-[#12203c] disabled:opacity-50"
              >
                Change my details
              </button>
              <button
                type="button"
                disabled={handoffLoading !== null}
                onClick={() => sendToAuction("signin")}
                className="text-sm font-semibold text-primary hover:text-primary-hover disabled:opacity-50"
              >
                {handoffLoading === "signin" ? "Signing in…" : "Already have an account? Sign in"}
              </button>
              {handoffError && <p className="text-sm text-error">{handoffError}</p>}
            </div>
          </>
        )}
        </div>
      </div>
    </div>
  );
}
