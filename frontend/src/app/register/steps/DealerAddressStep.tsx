"use client";

import { useEffect, useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import {
  Building2,
  Check,
  ChevronDown,
  FileText,
  Loader2,
  MapPin,
  Search,
  Upload,
  X,
} from 'lucide-react';
import { dealerAddressSchema } from '@/lib/validations/register';
import {
  SOCIAL_PLATFORMS,
  emptySocialLinks,
  parseSocialLinks,
  type SocialLinks,
  type SocialPlatformKey,
} from '@/lib/social';
import api from '@/lib/api';
import { ensureDealerApplicationDraft } from '../actions';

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
const MAX_BYTES = 10 * 1024 * 1024;

type DocType = 'company_registration' | 'business_address_proof' | 'director_id';

interface DocSlot {
  key: DocType;
  label: string;
  hint: string;
}

const DOC_SLOTS: DocSlot[] = [
  {
    key: 'company_registration',
    label: 'Company Registration',
    hint: 'Companies House certificate or equivalent incorporation document.',
  },
  {
    key: 'business_address_proof',
    label: 'Business Address Proof',
    hint: 'Registered company address or place-of-work ID document.',
  },
  {
    key: 'director_id',
    label: "Director's Personal ID",
    hint: 'Government photo ID of the company director (passport, driving licence, national ID).',
  },
];

interface DealerDocumentMeta {
  id: string;
  documentType: string;
  originalFilename: string;
  contentType: string;
  sizeBytes: number;
  uploadedAt: string;
}

type DealerAddressFormValues = ReturnType<typeof dealerAddressSchema['parse']>;

export interface DealerAddressValues {
  businessName: string;
  businessAddress: string;
  addressPlaceId: string;
  addressLatitude: string;
  addressLongitude: string;
  city: string;
  socialLinks: SocialLinks;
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

function formatBytes(n: number): string {
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

interface DocumentSlotProps {
  slot: DocSlot;
  doc: DealerDocumentMeta | null;
  uploading: boolean;
  error: string;
  onPick: (file: File) => void;
  onRemove: () => void;
}

function DocumentSlotCard({
  slot,
  doc,
  uploading,
  error,
  onPick,
  onRemove,
}: DocumentSlotProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div
      className={`rounded-xl border p-4 transition-colors ${
        doc
          ? 'border-primary/40 bg-primary/5'
          : error
            ? 'border-error/40 bg-error/5'
            : 'border-neutral-7 bg-neutral-9/30'
      }`}
    >
      <div className="mb-2 flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-black">
            {slot.label} <span className="text-error">*</span>
          </p>
          <p className="mt-0.5 text-xs text-neutral-5">{slot.hint}</p>
        </div>
        {doc && (
          <span className="shrink-0 inline-flex items-center gap-1 rounded-full bg-primary/10 px-2 py-0.5 text-[11px] font-medium text-primary">
            <Check className="h-3 w-3" /> Uploaded
          </span>
        )}
      </div>

      {!doc && !uploading && (
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className="w-full rounded-lg border border-dashed border-neutral-7 bg-white py-3 text-sm font-medium text-neutral-3 transition-colors hover:border-primary/50 hover:text-primary"
        >
          <Upload className="mx-auto mb-1 h-4 w-4" />
          Choose file (PDF, JPG, PNG · max 10 MB)
        </button>
      )}

      {uploading && (
        <div className="flex items-center justify-center gap-2 rounded-lg border border-neutral-7 bg-white py-3 text-sm text-neutral-4">
          <Loader2 className="h-4 w-4 animate-spin" /> Uploading…
        </div>
      )}

      {doc && (
        <div className="flex items-center justify-between gap-3 rounded-lg border border-neutral-8 bg-white px-3 py-2">
          <div className="flex min-w-0 items-center gap-2">
            <FileText className="h-4 w-4 shrink-0 text-primary" />
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-black">
                {doc.originalFilename}
              </p>
              <p className="text-[11px] text-neutral-5">
                {formatBytes(doc.sizeBytes)}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="text-xs font-medium text-primary hover:underline"
            >
              Replace
            </button>
            <button
              type="button"
              onClick={onRemove}
              aria-label="Remove document"
              className="text-neutral-5 hover:text-error"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {error && <p className="mt-2 text-xs text-error">{error}</p>}

      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onPick(f);
          e.currentTarget.value = '';
        }}
      />
    </div>
  );
}

export default function DealerAddressStep({ defaultValues, onComplete }: Props) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY ?? '';
  const devMode = !apiKey;

  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [open, setOpen] = useState(false);
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [placesError, setPlacesError] = useState('');
  const [sessionToken, setSessionToken] = useState('');

  // Documents state — keyed by document type.
  const [docs, setDocs] = useState<Record<DocType, DealerDocumentMeta | null>>({
    company_registration: null,
    business_address_proof: null,
    director_id: null,
  });
  const [uploadingType, setUploadingType] = useState<DocType | null>(null);
  const [docErrors, setDocErrors] = useState<Record<DocType, string>>({
    company_registration: '',
    business_address_proof: '',
    director_id: '',
  });
  const [docsLoaded, setDocsLoaded] = useState(false);
  const [submitAttempted, setSubmitAttempted] = useState(false);

  // Optional website + social links — kept outside react-hook-form (like docs),
  // validated on submit.
  const [social, setSocial] = useState<Record<SocialPlatformKey, string>>({
    ...emptySocialLinks(),
    ...defaultValues.socialLinks,
  });
  const [socialErrors, setSocialErrors] = useState<
    Partial<Record<SocialPlatformKey, string>>
  >({});
  // Collapsed by default; opened if the dealer already has links (resume).
  const [socialsOpen, setSocialsOpen] = useState(
    Object.keys(defaultValues.socialLinks ?? {}).length > 0,
  );

  const wrapperRef = useRef<HTMLFormElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    register,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<DealerAddressFormValues>({
    resolver: zodResolver(dealerAddressSchema),
    defaultValues,
  });

  const businessAddress = watch('businessAddress');

  // Initial mount: ensure draft application row exists, then load existing docs.
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      await ensureDealerApplicationDraft();
      try {
        const res = await api.get<DealerDocumentMeta[]>('/dealer/documents');
        if (cancelled) return;
        const next: Record<DocType, DealerDocumentMeta | null> = {
          company_registration: null,
          business_address_proof: null,
          director_id: null,
        };
        for (const d of res.data) {
          if (d.documentType in next) {
            next[d.documentType as DocType] = d;
          }
        }
        setDocs(next);
      } catch {
        // ignore — empty state
      } finally {
        if (!cancelled) setDocsLoaded(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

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

  const uploadDoc = async (type: DocType, file: File) => {
    setDocErrors((e) => ({ ...e, [type]: '' }));
    if (!ALLOWED_MIME.includes(file.type)) {
      setDocErrors((e) => ({
        ...e,
        [type]: 'Only PDF, JPG, and PNG files are allowed.',
      }));
      return;
    }
    if (file.size > MAX_BYTES) {
      setDocErrors((e) => ({
        ...e,
        [type]: 'File exceeds 10 MB.',
      }));
      return;
    }
    setUploadingType(type);
    try {
      const fd = new FormData();
      fd.append('file', file);
      fd.append('documentType', type);
      const res = await api.post<DealerDocumentMeta>('/dealer/documents', fd);
      setDocs((d) => ({ ...d, [type]: res.data }));
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? 'Upload failed. Please try again.';
      setDocErrors((e) => ({ ...e, [type]: msg }));
    } finally {
      setUploadingType(null);
    }
  };

  const removeDoc = async (type: DocType) => {
    const current = docs[type];
    if (!current) return;
    setDocErrors((e) => ({ ...e, [type]: '' }));
    try {
      await api.delete(`/dealer/documents/${current.id}`);
      setDocs((d) => ({ ...d, [type]: null }));
    } catch {
      setDocErrors((e) => ({ ...e, [type]: 'Remove failed. Please try again.' }));
    }
  };

  const allDocsPresent = DOC_SLOTS.every((s) => docs[s.key] !== null);

  const onSubmit = (values: DealerAddressFormValues) => {
    setSubmitAttempted(true);
    if (!allDocsPresent) return;

    const parsedSocial = parseSocialLinks(social);
    if (!parsedSocial.success) {
      setSocialErrors(parsedSocial.errors);
      setSocialsOpen(true);
      return;
    }

    if (devMode) {
      onComplete({
        ...values,
        addressPlaceId: 'dev-hardcoded',
        addressLatitude: '51.5074',
        addressLongitude: '-0.1278',
        city: values.city || 'London',
        socialLinks: parsedSocial.data,
      });
      return;
    }
    onComplete({ ...values, socialLinks: parsedSocial.data });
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

      {/* Documents — three typed slots */}
      <div>
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Verification Documents <span className="text-error">*</span>
        </label>
        <div className="space-y-2.5">
          {!docsLoaded && (
            <div className="flex items-center justify-center gap-2 rounded-lg border border-neutral-7 bg-white py-6 text-sm text-neutral-4">
              <Loader2 className="h-4 w-4 animate-spin" /> Loading documents…
            </div>
          )}
          {docsLoaded &&
            DOC_SLOTS.map((slot) => (
              <DocumentSlotCard
                key={slot.key}
                slot={slot}
                doc={docs[slot.key]}
                uploading={uploadingType === slot.key}
                error={docErrors[slot.key]}
                onPick={(file) => { void uploadDoc(slot.key, file); }}
                onRemove={() => { void removeDoc(slot.key); }}
              />
            ))}
        </div>
        {submitAttempted && !allDocsPresent && (
          <p className="mt-2 text-xs text-error">
            All three documents are required.
          </p>
        )}
      </div>

      {/* Website & social links — optional, collapsible accordion */}
      <div className="rounded-xl border border-neutral-7 bg-neutral-9/30">
        <button
          type="button"
          onClick={() => setSocialsOpen((o) => !o)}
          aria-expanded={socialsOpen}
          className="flex w-full items-center justify-between gap-3 px-4 py-3.5 text-left"
        >
          <div>
            <p className="text-sm font-medium text-black">
              Website & Social Links{' '}
              <span className="font-normal text-neutral-5">(optional)</span>
            </p>
            <p className="mt-0.5 text-xs text-neutral-5">
              Shown on your public dealer profile. Add any you have.
            </p>
          </div>
          <ChevronDown
            className={`h-5 w-5 shrink-0 text-neutral-5 transition-transform ${
              socialsOpen ? 'rotate-180' : ''
            }`}
          />
        </button>

        <div
          className={`grid transition-all duration-300 ease-in-out ${
            socialsOpen
              ? 'grid-rows-[1fr] opacity-100'
              : 'grid-rows-[0fr] opacity-0'
          }`}
        >
          <div className="overflow-hidden">
            <div className="space-y-2.5 border-t border-neutral-7 px-4 py-4">
              {SOCIAL_PLATFORMS.map((p) => {
                const Icon = p.icon;
                return (
                  <div key={p.key}>
                    <div className="relative">
                      <Icon
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
                        size={18}
                      />
                      <input
                        type="url"
                        aria-label={p.label}
                        placeholder={p.placeholder}
                        className={inputCls(!!socialErrors[p.key])}
                        value={social[p.key]}
                        onChange={(e) => {
                          const value = e.target.value;
                          setSocial((s) => ({ ...s, [p.key]: value }));
                          if (socialErrors[p.key]) {
                            setSocialErrors((er) => ({ ...er, [p.key]: '' }));
                          }
                        }}
                      />
                    </div>
                    {socialErrors[p.key] && (
                      <p className="mt-1 text-xs text-error">
                        {socialErrors[p.key]}
                      </p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>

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
        disabled={!!placesError || loadingAddress || uploadingType !== null}
        className="mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white transition-colors hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {loadingAddress ? 'Loading...' : 'Continue'}
      </button>
    </form>
  );
}
