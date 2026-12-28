'use client';

import { useState, useCallback, useRef } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Loader2, X } from 'lucide-react';
import api from '@/lib/api';
import { recogniseWatch } from '@/lib/watch-recognition';
import Step1Photos from '../../../seller/listings/new/steps/Step1Photos';
import Step2Details from '../../../seller/listings/new/steps/Step2Details';
import Step3Condition from '../../../seller/listings/new/steps/Step3Condition';
import type { ListingFormData } from '../../../seller/listings/new/ListingFlow';
import Step5Inventory from './Step5Inventory';
import type { InventoryStatus } from '@/lib/inventory';

const STEPS = [
  { title: 'Upload Watch Photos', desc: 'Take or upload high-quality photos of the watch.' },
  { title: 'Recognition Results', desc: 'Review the details detected by our system.' },
  { title: 'Condition & Accessories', desc: 'Provide condition and accessory information.' },
  { title: 'Price & Availability', desc: 'Set an asking price and listing status.' },
];

const TOTAL_STEPS = STEPS.length;

const INITIAL_FORM: ListingFormData = {
  brand: '',
  model: '',
  reference: '',
  serial: '',
  year: '',
  // Nothing preselected — the dealer must choose, same as listings.
  condition: '',
  accessories: { box: false, papers: false },
  description: '',
  aiValuationMin: 0,
  aiValuationMax: 0,
  expectedPrice: null,
  duration: '1h',
  customHours: 2,
  fulfilment: { ship: true, meetup: false },
  dealerRadiusMiles: 500,
};

export default function NewInventoryItemPage() {
  const router = useRouter();
  const [step, setStep] = useState(1);
  const [formData, setFormData] = useState<ListingFormData>(INITIAL_FORM);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoFiles, setPhotoFiles] = useState<File[]>([]);
  const [askingPrice, setAskingPrice] = useState<number | null>(null);
  const [status, setStatus] = useState<InventoryStatus>('available');
  const [actionLoading, setActionLoading] = useState(false);
  const [aiConfidence, setAiConfidence] = useState<
    'high' | 'medium' | 'low' | ''
  >('');
  const [saveError, setSaveError] = useState('');
  const errorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const updateForm = useCallback(
    (updates: Partial<ListingFormData>) =>
      setFormData((prev) => ({ ...prev, ...updates })),
    [],
  );

  const isStep2Valid =
    formData.brand.trim() !== '' &&
    formData.model.trim() !== '' &&
    (!formData.year || /^\d{4}s?$/.test(formData.year));

  const isStepValid = () => {
    if (step === 1) return photos.length > 0;
    if (step === 2) return isStep2Valid;
    if (step === 3) return formData.condition !== '';
    return true;
  };

  const showError = (text: string) => {
    if (errorTimerRef.current) clearTimeout(errorTimerRef.current);
    setSaveError(text);
    errorTimerRef.current = setTimeout(() => setSaveError(''), 8000);
  };

  const handleNext = async () => {
    if (!isStepValid()) return;
    if (step === 1) {
      setActionLoading(true);
      try {
        const result = await recogniseWatch(photoFiles);
        setAiConfidence((result.confidence as 'high' | 'medium' | 'low') || 'low');
        updateForm({ ...result });
      } catch {
        // AI failed — user fills manually
      } finally {
        setActionLoading(false);
      }
      setStep(2);
    } else if (step < TOTAL_STEPS) {
      setStep((s) => s + 1);
    } else {
      setActionLoading(true);
      try {
        const form = new FormData();
        form.append('brand', formData.brand);
        form.append('model', formData.model);
        form.append('reference', formData.reference);
        form.append('serial', formData.serial);
        form.append('year', formData.year);
        form.append('condition', formData.condition);
        form.append('description', formData.description);
        form.append('accessories[box]', String(formData.accessories.box));
        form.append('accessories[papers]', String(formData.accessories.papers));
        form.append('status', status);
        if (askingPrice && askingPrice > 0) {
          form.append('askingPrice', String(askingPrice));
        }
        photoFiles.forEach((f) => form.append('photos', f));

        await api.post('/dealer/inventory', form);
        router.push('/dealer/inventory');
      } catch (err: unknown) {
        const msg = (
          err as { response?: { data?: { message?: string | string[] } } }
        )?.response?.data?.message;
        showError(
          Array.isArray(msg)
            ? msg[0]
            : (msg ?? 'Something went wrong. Please try again.'),
        );
      } finally {
        setActionLoading(false);
      }
    }
  };

  const handleBack = () => {
    if (step === 1) router.push('/dealer/inventory');
    else setStep((s) => s - 1);
  };

  return (
    <div>
      {saveError && (
        <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-error text-white text-sm font-semibold px-5 py-3 rounded-xl shadow-lg max-w-md">
          <span>{saveError}</span>
          <button type="button" onClick={() => setSaveError('')}>
            <X className="w-4 h-4" />
          </button>
        </div>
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
          STEP {String(step).padStart(2, '0')}/
          {String(TOTAL_STEPS).padStart(2, '0')}
        </span>
      </div>

      {/* Progress bar */}
      <div className="w-full h-1.5 bg-neutral-8 rounded-full mb-8 md:mb-10">
        <div
          className="h-full bg-primary rounded-full transition-all duration-300"
          style={{ width: `${(step / TOTAL_STEPS) * 100}%` }}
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
        {step === 4 && (
          <Step5Inventory
            formData={formData}
            askingPrice={askingPrice}
            status={status}
            onAskingPriceChange={setAskingPrice}
            onStatusChange={setStatus}
            firstPhoto={photos[0]}
          />
        )}
      </div>

      {/* Actions */}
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
              ? 'Analysing...'
              : step === TOTAL_STEPS
                ? 'Saving...'
                : 'Processing...'
            : step === 1
              ? 'Next'
              : step === TOTAL_STEPS
                ? 'Add to inventory'
                : 'Confirm & Continue'}
        </button>
      </div>
    </div>
  );
}
