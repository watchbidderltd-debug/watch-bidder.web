"use client";

import { useState, useRef, useEffect, useCallback } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Search, MapPin, Loader2 } from 'lucide-react';
import api from '@/lib/api';

const postalCodeSchema = z.object({
  postalCode: z.string().min(1, 'Please select a postal code from the list'),
});

type PostalCodeValues = z.infer<typeof postalCodeSchema>;

interface PostcodeResult {
  postcode: string;
  display: string;
}

interface Props {
  defaultValue: string;
  onComplete: (postalCode: string) => void;
}

export default function PostalCodeStep({ defaultValue, onComplete }: Props) {
  const [searchQuery, setSearchQuery] = useState(defaultValue);
  const [results, setResults] = useState<PostcodeResult[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors },
  } = useForm<PostalCodeValues>({
    resolver: zodResolver(postalCodeSchema),
    defaultValues: { postalCode: defaultValue },
  });

  const postalCode = watch('postalCode');

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const fetchResults = useCallback(async (q: string) => {
    const normalized = q.replace(/\s/g, '');
    if (normalized.length < 4) {
      setResults([]);
      setLoading(false);
      return;
    }
    setLoading(true);
    setSearchError(false);
    try {
      const { data } = await api.get<PostcodeResult[]>('/postcodes/search', {
        params: { q },
      });
      setResults(data);
      setDropdownOpen(data.length > 0);
    } catch {
      setSearchError(true);
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    if (value !== postalCode) {
      setValue('postalCode', '', { shouldValidate: false });
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => { void fetchResults(value); }, 300);
  };

  const handleSelect = (result: PostcodeResult) => {
    setSearchQuery(result.display);
    setValue('postalCode', result.display, { shouldValidate: true });
    setDropdownOpen(false);
    setResults([]);
  };

  return (
    <form
      className="postal-code-step space-y-4"
      onSubmit={handleSubmit((values) => onComplete(values.postalCode))}
      noValidate
    >
      <Controller
        name="postalCode"
        control={control}
        render={() => (
          <div className="postal-code-step__search-field" ref={wrapperRef}>
            <label className="mb-1.5 block text-sm font-medium text-neutral-1">
              Postal Code <span className="text-error">*</span>
            </label>

            <div className="postal-code-step__input-wrapper relative">
              {loading ? (
                <Loader2
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 animate-spin text-neutral-5"
                  size={18}
                />
              ) : (
                <Search
                  className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
                  size={18}
                />
              )}
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => handleSearchChange(e.target.value)}
                onFocus={() => results.length > 0 && setDropdownOpen(true)}
                placeholder="Start typing a UK postcode…"
                className={`w-full rounded-lg border bg-white py-3 pl-11 pr-4 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary ${
                  errors.postalCode ? 'border-error' : 'border-neutral-7'
                }`}
              />

              {dropdownOpen && results.length > 0 && (
                <div className="postal-code-step__dropdown absolute left-0 right-0 z-20 mt-1 max-h-60 overflow-y-auto rounded-lg border border-neutral-7 bg-white shadow-lg">
                  {results.map((r) => (
                    <button
                      key={r.postcode}
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSelect(r)}
                      className="postal-code-step__dropdown-item flex w-full items-center justify-between border-b border-neutral-8 px-4 py-3 text-left last:border-0 hover:bg-neutral-9 transition-colors"
                    >
                      <span className="text-sm font-semibold text-black">
                        {r.display}
                      </span>
                      <MapPin className="h-3.5 w-3.5 text-neutral-5" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {errors.postalCode && (
              <p className="mt-1 text-xs text-error">
                {errors.postalCode.message}
              </p>
            )}
            {searchError && (
              <p className="mt-1 text-xs text-error">
                Postcode search unavailable. Please try again.
              </p>
            )}
            {!postalCode && !errors.postalCode && !searchError && (
              <p className="mt-2 text-xs text-neutral-5">
                Type at least 4 characters to search. We use your postcode to
                connect you with nearby dealers.
              </p>
            )}
          </div>
        )}
      />

      {postalCode && (
        <div className="postal-code-step__selected-badge flex items-center gap-2 rounded-lg bg-success/10 px-4 py-2.5 text-success">
          <MapPin className="h-4 w-4 shrink-0" />
          <p className="text-sm font-semibold">{postalCode}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={!postalCode}
        className="postal-code-step__continue-btn mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        Continue
      </button>
    </form>
  );
}
