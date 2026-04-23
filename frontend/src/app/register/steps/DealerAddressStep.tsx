"use client";

import { useEffect, useRef, useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Building2, FileText, MapPin, Search, Upload, X } from 'lucide-react';
import { dealerAddressSchema } from '@/lib/validations/register';

type Prediction = {
  description: string;
  placeId: string;
};

type PlaceAddressComponent = {
  longText?: string;
  types?: string[];
};

type PlaceDetails = {
  formattedAddress?: string;
  addressComponents?: PlaceAddressComponent[];
  location?: {
    latitude?: number;
    longitude?: number;
  };
};

const ALLOWED_MIME = ['application/pdf', 'image/jpeg', 'image/png'];

const dealerAddressFormSchema = dealerAddressSchema.extend({
  documents: z
    .array(z.instanceof(File))
    .min(1, 'At least one verification document is required.'),
});

type DealerAddressFormValues = z.infer<typeof dealerAddressFormSchema>;

export interface DealerAddressValues {
  businessName: string;
  businessAddress: string;
  addressPlaceId: string;
  addressLatitude: string;
  addressLongitude: string;
  city: string;
  documents: File[];
}

interface Props {
  defaultValues: DealerAddressValues;
  onComplete: (values: DealerAddressValues) => void;
}

const AUTOCOMPLETE_URL = 'https://places.googleapis.com/v1/places:autocomplete';
const PLACE_DETAILS_URL = 'https://places.googleapis.com/v1/places';
const AUTOCOMPLETE_FIELDS =
  'suggestions.placePrediction.placeId,suggestions.placePrediction.text';
const DETAILS_FIELDS = 'formattedAddress,addressComponents,location';

const cityFromComponents = (components: PlaceAddressComponent[] = []): string => {
  const cityComponent =
    components.find((c) => c.types?.includes('postal_town')) ??
    components.find((c) => c.types?.includes('locality')) ??
    components.find((c) => c.types?.includes('administrative_area_level_2'));
  return cityComponent?.longText ?? '';
};

const inputCls = (error: boolean) =>
  `w-full rounded-lg border bg-white py-3 pl-11 pr-4 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary ${
    error ? 'border-error' : 'border-neutral-7'
  }`;

export default function DealerAddressStep({ defaultValues, onComplete }: Props) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY ?? '';
  const devMode = !apiKey;

  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [open, setOpen] = useState(false);
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [placesError, setPlacesError] = useState('');
  const [sessionToken, setSessionToken] = useState('');

  const wrapperRef = useRef<HTMLFormElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const {
    register,
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<DealerAddressFormValues>({
    resolver: zodResolver(dealerAddressFormSchema),
    defaultValues: {
      ...defaultValues,
      documents: defaultValues.documents,
    },
  });

  const documents = watch('documents');
  const businessAddress = watch('businessAddress');

  useEffect(() => {
    const onOutsideClick = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!wrapperRef.current?.contains(target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', onOutsideClick);
    return () => document.removeEventListener('mousedown', onOutsideClick);
  }, []);

  const searchAddress = async (value: string) => {
    if (!apiKey || !value.trim()) {
      setPredictions([]);
      setOpen(false);
      return;
    }

    const activeSessionToken = sessionToken || crypto.randomUUID();
    if (!sessionToken) setSessionToken(activeSessionToken);

    setLoadingAddress(true);
    setPlacesError('');

    try {
      const response = await fetch(AUTOCOMPLETE_URL, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Goog-Api-Key': apiKey,
          'X-Goog-FieldMask': AUTOCOMPLETE_FIELDS,
        },
        body: JSON.stringify({
          input: value,
          includedRegionCodes: ['gb'],
          includedPrimaryTypes: ['street_address', 'premise', 'subpremise'],
          languageCode: 'en',
          sessionToken: activeSessionToken,
        }),
      });

      if (!response.ok) throw new Error('Autocomplete failed');

      const json = (await response.json()) as {
        suggestions?: Array<{
          placePrediction?: { placeId?: string; text?: { text?: string } };
        }>;
      };

      const nextPredictions = (json.suggestions ?? [])
        .map((item) => ({
          placeId: item.placePrediction?.placeId ?? '',
          description: item.placePrediction?.text?.text ?? '',
        }))
        .filter((item) => item.placeId && item.description)
        .slice(0, 6);

      setPredictions(nextPredictions);
      setOpen(nextPredictions.length > 0);
    } catch {
      setPredictions([]);
      setOpen(false);
      setPlacesError('Unable to load address suggestions. Please try again.');
    } finally {
      setLoadingAddress(false);
    }
  };

  const selectPrediction = async (prediction: Prediction) => {
    if (!apiKey) return;

    setLoadingAddress(true);
    setPlacesError('');

    try {
      const response = await fetch(
        `${PLACE_DETAILS_URL}/${encodeURIComponent(prediction.placeId)}?languageCode=en&regionCode=GB${sessionToken ? `&sessionToken=${encodeURIComponent(sessionToken)}` : ''}`,
        {
          method: 'GET',
          headers: {
            'X-Goog-Api-Key': apiKey,
            'X-Goog-FieldMask': DETAILS_FIELDS,
          },
        },
      );

      if (!response.ok) throw new Error('Place details failed');

      const place = (await response.json()) as PlaceDetails;
      const formatted = prediction.description || place.formattedAddress || '';
      const resolvedCity = cityFromComponents(place.addressComponents);
      const latitude = place.location?.latitude;
      const longitude = place.location?.longitude;

      if (latitude == null || longitude == null)
        throw new Error('Place location missing');

      setValue('businessAddress', formatted, { shouldValidate: true });
      setValue('addressPlaceId', prediction.placeId, { shouldValidate: true });
      setValue('addressLatitude', String(latitude), { shouldValidate: true });
      setValue('addressLongitude', String(longitude), { shouldValidate: true });
      if (!watch('city') && resolvedCity) {
        setValue('city', resolvedCity, { shouldValidate: true });
      }

      setOpen(false);
      setPredictions([]);
      setSessionToken('');
    } catch {
      setPlacesError(
        'Unable to load selected address details. Please try again.',
      );
    } finally {
      setLoadingAddress(false);
    }
  };

  const handleAddressChange = (value: string) => {
    setValue('businessAddress', value, { shouldValidate: false });
    setValue('addressPlaceId', '', { shouldValidate: false });
    setValue('addressLatitude', '', { shouldValidate: false });
    setValue('addressLongitude', '', { shouldValidate: false });

    if (devMode) return;

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(
      () => { void searchAddress(value); },
      250,
    );
  };

  const normalizeFiles = (files: FileList | null): File[] => {
    if (!files) return [];
    return Array.from(files).filter((f) => ALLOWED_MIME.includes(f.type));
  };

  const addFiles = (incoming: File[]) => {
    const deduped = [...documents];
    for (const file of incoming) {
      const exists = deduped.some(
        (d) => d.name === file.name && d.size === file.size && d.type === file.type,
      );
      if (!exists) deduped.push(file);
    }
    setValue('documents', deduped, { shouldValidate: true });
  };

  const removeFile = (index: number) => {
    setValue(
      'documents',
      documents.filter((_, i) => i !== index),
      { shouldValidate: true },
    );
  };

  const onSubmit = (values: DealerAddressFormValues) => {
    if (devMode) {
      onComplete({
        ...values,
        addressPlaceId: 'dev-hardcoded',
        addressLatitude: '51.5074',
        addressLongitude: '-0.1278',
        city: values.city || 'London',
      });
      return;
    }
    onComplete(values);
  };

  return (
    <form
      className="dealer-address-step space-y-4"
      ref={wrapperRef}
      onSubmit={handleSubmit(onSubmit)}
      noValidate
    >
      {/* Business Name */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Business Name <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Building2
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
            size={18}
          />
          <input
            type="text"
            placeholder="e.g. London Watch Co Ltd"
            className={inputCls(!!errors.businessName)}
            {...register('businessName')}
          />
        </div>
        {errors.businessName && (
          <p className="mt-1 text-xs text-error">{errors.businessName.message}</p>
        )}
      </div>

      {/* Business Address */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Business Address <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
            size={18}
          />
          <input
            type="text"
            value={businessAddress}
            onChange={(e) => handleAddressChange(e.target.value)}
            onFocus={() => predictions.length > 0 && setOpen(true)}
            placeholder="Start typing your business address"
            className={inputCls(!!errors.addressPlaceId || !!errors.businessAddress)}
          />
        </div>

        {open && predictions.length > 0 && (
          <div className="mt-1 max-h-60 overflow-y-auto rounded-lg border border-neutral-7 bg-white shadow-lg">
            {predictions.map((prediction) => (
              <button
                key={prediction.placeId}
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => { void selectPrediction(prediction); }}
                className="flex w-full items-center justify-between border-b border-neutral-8 px-4 py-3 text-left transition-colors last:border-0 hover:bg-neutral-9"
              >
                <span className="text-sm font-medium text-black">
                  {prediction.description}
                </span>
                <MapPin className="h-3.5 w-3.5 text-neutral-5" />
              </button>
            ))}
          </div>
        )}

        {(errors.addressPlaceId ?? errors.businessAddress) && (
          <p className="mt-1 text-xs text-error">
            {errors.addressPlaceId?.message ?? errors.businessAddress?.message}
          </p>
        )}
        {!errors.addressPlaceId && !errors.businessAddress && (
          <p className="mt-2 text-xs text-neutral-5">
            Select from dropdown only. Free-text address is not accepted.
          </p>
        )}
      </div>

      {/* Document Upload */}
      <Controller
        name="documents"
        control={control}
        render={() => (
          <div>
            <label className="mb-1.5 block text-sm font-medium text-neutral-1">
              Business Verification Documents <span className="text-error">*</span>
            </label>

            <div
              onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
              onDragLeave={() => setDragOver(false)}
              onDrop={(e) => {
                e.preventDefault();
                setDragOver(false);
                addFiles(normalizeFiles(e.dataTransfer.files));
              }}
              onClick={() => fileInputRef.current?.click()}
              className={`cursor-pointer rounded-xl border-2 border-dashed p-5 text-center transition-colors ${
                dragOver
                  ? 'border-primary bg-primary/5'
                  : 'border-neutral-7 bg-neutral-9/30 hover:border-primary/50'
              }`}
            >
              <Upload className="mx-auto mb-2 h-7 w-7 text-neutral-5" />
              <p className="text-sm font-medium text-black mb-0.5">
                Upload business documents
              </p>
              <p className="text-xs text-neutral-5">
                Certificate of incorporation, licence, or proof of registration
              </p>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              multiple
              className="hidden"
              onChange={(e) => {
                addFiles(normalizeFiles(e.target.files));
                e.currentTarget.value = '';
              }}
            />

            {documents.length > 0 && (
              <div className="mt-2 space-y-2 rounded-xl border border-neutral-7 bg-white p-3">
                {documents.map((file, index) => (
                  <div
                    key={`${file.name}-${file.size}-${index}`}
                    className="flex items-center justify-between rounded-lg border border-neutral-8 px-3 py-2"
                  >
                    <div className="flex min-w-0 items-center gap-2">
                      <FileText className="h-3.5 w-3.5 shrink-0 text-primary" />
                      <p className="truncate text-xs font-medium text-black">
                        {file.name}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={(e) => { e.stopPropagation(); removeFile(index); }}
                      className="ml-2 text-neutral-5 transition-colors hover:text-error"
                      aria-label="Remove document"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {errors.documents && (
              <p className="mt-1 text-xs text-error">
                {errors.documents.message}
              </p>
            )}
          </div>
        )}
      />

      {/* Info box */}
      <div className="rounded-lg border border-primary/20 bg-primary/5 px-4 py-3 flex items-start gap-3">
        <FileText className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
        <p className="text-xs text-neutral-3">
          Your documents will be reviewed by our team. Verification typically
          takes 1–2 business days.
        </p>
      </div>

      {placesError && (
        <p className="rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {placesError}
        </p>
      )}

      <button
        type="submit"
        disabled={!!placesError || loadingAddress}
        className="mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loadingAddress ? 'Loading...' : 'Continue'}
      </button>
    </form>
  );
}
