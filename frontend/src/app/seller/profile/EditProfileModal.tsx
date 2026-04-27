"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { X, User, Phone, Mail, MapPin, Camera, Loader2 } from "lucide-react";
import { AsYouType, parsePhoneNumberFromString } from "libphonenumber-js";
import { isValidPhoneNumber } from "react-phone-number-input";
import api from "@/lib/api";

function formatPhoneForDisplay(phone: string) {
  const value = phone.trim();
  if (!value) return "";

  const parsed = parsePhoneNumberFromString(value, "GB");
  if (parsed?.isValid()) {
    return parsed.formatNational();
  }

  return new AsYouType("GB").input(value);
}

interface PostcodeResult {
  postcode: string;
  display: string;
}

interface Props {
  initialFirstName: string;
  initialLastName: string;
  initialPhone: string;
  initialEmail: string;
  initialPostalCode: string;
  initialPostalArea: string;
  onSave: (data: { firstName: string; lastName: string; phone: string; postalCode: string; postalArea: string }) => void;
  onClose: () => void;
}

function Field({
  label,
  icon,
  value,
  onChange,
  placeholder,
  type = "text",
  readOnly = false,
  error,
  autoComplete,
  required = false,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange?: (v: string) => void;
  placeholder: string;
  type?: string;
  readOnly?: boolean;
  error?: string;
  autoComplete?: string;
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 flex-1">
      <div className="flex items-center">
        <span className="text-[11px] font-medium text-neutral-4 opacity-80">{label}</span>
        {required && (
          <span className="text-[13px] font-semibold text-error opacity-80">*</span>
        )}
      </div>
      <div className={`flex items-center gap-1 px-4 py-3.5 bg-white outline ${error ? "outline-error" : "outline-neutral-8"} ${readOnly ? "opacity-60" : ""}`}>
        <span className="text-neutral-2 opacity-40 shrink-0">{icon}</span>
        <input
          type={type}
          autoComplete={autoComplete}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          placeholder={placeholder}
          readOnly={readOnly}
          className={`flex-1 text-[13px] text-black/50 bg-transparent focus:outline-none placeholder:text-black/50 ${readOnly ? "pointer-events-none cursor-default select-none" : ""}`}
        />
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

export default function EditProfileModal({
  initialFirstName,
  initialLastName,
  initialPhone,
  initialEmail,
  initialPostalCode,
  initialPostalArea,
  onSave,
  onClose,
}: Props) {
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [phone, setPhone] = useState(formatPhoneForDisplay(initialPhone));

  const [searchQuery, setSearchQuery] = useState(initialPostalArea || initialPostalCode);
  const [postalCode, setPostalCode] = useState(initialPostalCode);
  const [results, setResults] = useState<PostcodeResult[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [searchError, setSearchError] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [firstNameError, setFirstNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [postalCodeError, setPostalCodeError] = useState("");

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node))
        setDropdownOpen(false);
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const fetchResults = useCallback(async (q: string) => {
    const normalized = q.replace(/\s/g, "");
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
    setPostalCodeError("");
    if (value !== postalCode) setPostalCode("");
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => fetchResults(value), 300);
  };

  const handleSelect = (result: PostcodeResult) => {
    setSearchQuery(result.display);
    setPostalCode(result.postcode);
    setPostalCodeError("");
    setDropdownOpen(false);
    setResults([]);
  };

  const handleSave = async () => {
    setFirstNameError("");
    setPhoneError("");
    setPostalCodeError("");
    setSaveError("");

    const normalizedFirstName = firstName.trim();
    const normalizedLastName = lastName.trim();
    const normalizedPhone = phone.trim();
    const normalizedPostalCode = postalCode.trim();

    if (!normalizedFirstName) {
      setFirstNameError("First name is required.");
      return;
    }

    if (!normalizedPhone) {
      setPhoneError("Phone number is required.");
      return;
    }

    if (!isValidPhoneNumber(normalizedPhone, "GB")) {
      setPhoneError("Please enter a valid UK number (e.g. 07123 456789).");
      return;
    }

    if (!normalizedPostalCode) {
      setPostalCodeError("Postal code is required. Please choose from suggestions.");
      return;
    }

    setSaving(true);
    try {
      await api.patch('/users/me', {
        name: [normalizedFirstName, normalizedLastName].filter(Boolean).join(" "),
        phone: normalizedPhone,
        postalCode: normalizedPostalCode,
        postalArea: undefined,
      });
      onSave({
        firstName: normalizedFirstName,
        lastName: normalizedLastName,
        phone: normalizedPhone,
        postalCode: normalizedPostalCode,
        postalArea: "",
      });
      onClose();
    } catch {
      setSaveError("Could not save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-start sm:items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="relative bg-neutral-9 p-4 sm:p-6 w-full max-w-209.75 flex flex-col gap-4 my-auto">

        <button
          onClick={onClose}
          className="absolute top-6 right-6 w-6 h-6 flex items-center justify-center bg-neutral-8 outline outline-neutral-6 hover:bg-neutral-7 transition-colors"
        >
          <X className="w-3.5 h-3.5 text-neutral-4" />
        </button>

        <h2 className="text-xl sm:text-[26px] font-semibold text-black leading-8">Profile editing</h2>

        <div
          className="bg-white p-4 sm:p-6 flex flex-col items-center gap-4 sm:gap-6"
          style={{ boxShadow: "0px 0px 3px rgba(182,182,182,0.30)", outline: "1px #EBEEF2 solid" }}
        >
          <div className="relative shrink-0">
            <div className="w-20 h-20 sm:w-30 sm:h-30 rounded-full bg-[#D9D9D9] border border-neutral-9 flex items-center justify-center overflow-hidden">
              <User className="w-8 h-8 sm:w-12 sm:h-12 text-neutral-5" />
            </div>
            <button className="absolute bottom-0 right-0 w-8 h-8 sm:w-10 sm:h-10 bg-primary rounded-full flex items-center justify-center outline-2 outline-white hover:bg-primary/90 transition-colors">
              <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
            </button>
          </div>

          <div className="w-full flex flex-col gap-6">
            <div className="flex flex-col sm:flex-row gap-3">
              <Field label="First Name" icon={<User className="w-5 h-5" />} value={firstName} onChange={setFirstName} placeholder="First Name" error={firstNameError} required />
              <Field label="Last Name" icon={<User className="w-5 h-5" />} value={lastName} onChange={setLastName} placeholder="Last Name" />
            </div>

            <div className="flex flex-col sm:flex-row gap-3">
              <Field
                label="Phone number"
                icon={<Phone className="w-5 h-5" />}
                value={phone}
                onChange={(value) => {
                  setPhoneError("");
                  setPhone(new AsYouType("GB").input(value));
                }}
                placeholder="07123 456789"
                error={phoneError}
                type="tel"
                autoComplete="tel-national"
                required
              />
              <Field label="Email Address" icon={<Mail className="w-5 h-5" />} value={initialEmail} placeholder="Email" readOnly />
            </div>

            {/* location — searchable postcode */}
            <div className="flex flex-col gap-2 flex-1" ref={wrapperRef}>
              <div className="flex items-center">
                <span className="text-[11px] font-medium text-neutral-4 opacity-80">Location</span>
                <span className="text-[13px] font-semibold text-error opacity-80">*</span>
              </div>
              <div className="relative">
                <div className="flex items-center gap-1 px-4 py-3.5 bg-white outline outline-neutral-8">
                  <span className="text-neutral-2 opacity-40 shrink-0">
                    {loading ? (
                      <Loader2 className="w-5 h-5 animate-spin" />
                    ) : (
                      <MapPin className="w-5 h-5" />
                    )}
                  </span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    onFocus={() => results.length > 0 && setDropdownOpen(true)}
                    placeholder="Start typing a UK postcode…"
                    className="flex-1 text-[13px] text-black/50 bg-transparent focus:outline-none placeholder:text-black/50"
                  />
                </div>
                {dropdownOpen && results.length > 0 && (
                  <div className="absolute left-0 right-0 z-20 mt-0.5 max-h-50 overflow-y-auto border border-neutral-8 bg-white shadow-md">
                    {results.map((r) => (
                      <button
                        key={r.postcode}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelect(r)}
                        className="flex w-full items-center justify-between border-b border-neutral-8 px-4 py-3 text-left last:border-0 hover:bg-neutral-9 transition-colors"
                      >
                        <span className="text-[13px] font-semibold text-black">{r.display}</span>
                        <MapPin className="h-3.5 w-3.5 text-neutral-5" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {searchError && (
                <p className="text-xs text-error">Postcode search unavailable. Please try again.</p>
              )}
              {postalCodeError && (
                <p className="text-xs text-error">{postalCodeError}</p>
              )}
              {!postalCode && !searchError && (
                <p className="text-xs text-neutral-5">
                  Type at least 4 characters to search. We use your postcode to connect you with nearby dealers.
                </p>
              )}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2 w-full sm:w-83.75 sm:self-end">
          {saveError && <p className="text-xs text-error w-full text-right">{saveError}</p>}
          <div className="flex gap-2 w-full">
            <button onClick={onClose} disabled={saving} className="flex-1 py-3 px-6 text-sm text-primary border border-primary bg-white hover:bg-primary/5 transition-colors disabled:opacity-50">
              Cancel
            </button>
            <button onClick={handleSave} disabled={saving} className="flex-1 py-3 px-6 text-sm text-white bg-primary border border-primary hover:bg-primary/90 transition-colors disabled:opacity-50">
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>

      </div>
    </div>
  );
}
