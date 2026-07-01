"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { X, User, Phone, Mail, Search, MapPin } from "lucide-react";
import { AsYouType, parsePhoneNumberFromString } from "libphonenumber-js";
import { isValidPhoneNumber } from "react-phone-number-input";
import api from "@/lib/api";
import {
  SOCIAL_PLATFORMS,
  emptySocialLinks,
  parseSocialLinks,
  type SocialLinks,
  type SocialPlatformKey,
} from "@/lib/social";

type Prediction = {
  description: string;
  placeId: string;
};

type PlaceAddressComponent = {
  longText?: string;
  shortText?: string;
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

interface Props {
  initialFirstName: string;
  initialLastName: string;
  initialPhone: string;
  initialEmail: string;
  initialAddressFormatted: string;
  initialAddressPlaceId: string;
  initialAddressLatitude: string;
  initialAddressLongitude: string;
  initialPostalCode: string;
  initialCity: string;
  initialSocialLinks: SocialLinks;
  onSave: (data: {
    firstName: string;
    lastName: string;
    phone: string;
    addressFormatted: string;
    addressPlaceId: string;
    addressLatitude: string;
    addressLongitude: string;
    postalCode: string;
    city: string;
    socialLinks: SocialLinks;
  }) => void;
  onClose: () => void;
}

const AUTOCOMPLETE_URL = "https://places.googleapis.com/v1/places:autocomplete";
const PLACE_DETAILS_URL = "https://places.googleapis.com/v1/places";
const AUTOCOMPLETE_FIELDS =
  "suggestions.placePrediction.placeId,suggestions.placePrediction.text";
const DETAILS_FIELDS = "formattedAddress,addressComponents,location";

function formatPhoneForDisplay(phone: string) {
  const value = phone.trim();
  if (!value) return "";

  const parsed = parsePhoneNumberFromString(value, "GB");
  if (parsed?.isValid()) {
    return parsed.formatNational();
  }

  return new AsYouType("GB").input(value);
}

function getComponent(
  components: PlaceAddressComponent[] = [],
  type: string,
  preferShort = false,
) {
  const match = components.find((component) => component.types?.includes(type));
  if (!match) return "";
  if (preferShort && match.shortText) return match.shortText;
  return match.longText ?? "";
}

function resolveCity(components: PlaceAddressComponent[] = []) {
  return (
    getComponent(components, "postal_town") ||
    getComponent(components, "locality") ||
    getComponent(components, "administrative_area_level_2")
  );
}

function Field({
  label,
  icon,
  value,
  onChange,
  placeholder,
  error,
  type = "text",
  readOnly = false,
  required = false,
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange?: (value: string) => void;
  placeholder: string;
  error?: string;
  type?: string;
  readOnly?: boolean;
  required?: boolean;
}) {
  return (
    <div className="flex flex-col gap-2 flex-1">
      <div className="flex items-center">
        <span className="text-[11px] font-medium text-neutral-4 opacity-80">
          {label}
        </span>
        {required && (
          <span className="text-[13px] font-semibold text-error opacity-80">*</span>
        )}
      </div>
      <div
        className={`flex items-center gap-1 px-4 py-3.5 bg-white outline ${
          error ? "outline-error" : "outline-neutral-8"
        } ${readOnly ? "opacity-60" : ""}`}
      >
        <span className="text-neutral-2 opacity-40 shrink-0">{icon}</span>
        <input
          type={type}
          value={value}
          onChange={(event) => onChange?.(event.target.value)}
          placeholder={placeholder}
          readOnly={readOnly}
          className={`flex-1 text-[13px] text-black/50 bg-transparent focus:outline-none placeholder:text-black/50 ${
            readOnly ? "pointer-events-none cursor-default select-none" : ""
          }`}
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
  initialAddressFormatted,
  initialAddressPlaceId,
  initialAddressLatitude,
  initialAddressLongitude,
  initialPostalCode,
  initialCity,
  initialSocialLinks,
  onSave,
  onClose,
}: Props) {
  const apiKey = process.env.NEXT_PUBLIC_GOOGLE_PLACES_API_KEY ?? "";
  const [firstName, setFirstName] = useState(initialFirstName);
  const [lastName, setLastName] = useState(initialLastName);
  const [phone, setPhone] = useState(formatPhoneForDisplay(initialPhone));
  const [addressInput, setAddressInput] = useState(initialAddressFormatted);
  const [addressFormatted, setAddressFormatted] = useState(initialAddressFormatted);
  const [addressPlaceId, setAddressPlaceId] = useState(initialAddressPlaceId);
  const [addressLatitude, setAddressLatitude] = useState(initialAddressLatitude);
  const [addressLongitude, setAddressLongitude] = useState(initialAddressLongitude);
  const [postalCode, setPostalCode] = useState(initialPostalCode);
  const [city, setCity] = useState(initialCity);
  const [social, setSocial] = useState<Record<SocialPlatformKey, string>>({
    ...emptySocialLinks(),
    ...initialSocialLinks,
  });
  const [socialErrors, setSocialErrors] = useState<
    Partial<Record<SocialPlatformKey, string>>
  >({});

  const [predictions, setPredictions] = useState<Prediction[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [loadingAddress, setLoadingAddress] = useState(false);
  const [placesError, setPlacesError] = useState("");
  const [sessionToken, setSessionToken] = useState("");

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [firstNameError, setFirstNameError] = useState("");
  const [phoneError, setPhoneError] = useState("");
  const [addressError, setAddressError] = useState("");

  const wrapperRef = useRef<HTMLDivElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(event.target as Node)) {
        setDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const searchAddress = useCallback(
    async (value: string) => {
      if (!apiKey || !value.trim()) {
        setPredictions([]);
        setDropdownOpen(false);
        return;
      }

      const activeSessionToken = sessionToken || crypto.randomUUID();
      if (!sessionToken) setSessionToken(activeSessionToken);

      setLoadingAddress(true);
      setPlacesError("");

      try {
        const response = await fetch(AUTOCOMPLETE_URL, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": AUTOCOMPLETE_FIELDS,
          },
          body: JSON.stringify({
            input: value,
            includedRegionCodes: ["gb"],
            includedPrimaryTypes: ["street_address", "premise", "subpremise"],
            languageCode: "en",
            sessionToken: activeSessionToken,
          }),
        });

        if (!response.ok) throw new Error("Autocomplete failed");

        const json = (await response.json()) as {
          suggestions?: Array<{
            placePrediction?: { placeId?: string; text?: { text?: string } };
          }>;
        };

        const nextPredictions = (json.suggestions ?? [])
          .map((item) => ({
            placeId: item.placePrediction?.placeId ?? "",
            description: item.placePrediction?.text?.text ?? "",
          }))
          .filter((item) => item.placeId && item.description)
          .slice(0, 6);

        setPredictions(nextPredictions);
        setDropdownOpen(nextPredictions.length > 0);
      } catch {
        setPredictions([]);
        setDropdownOpen(false);
        setPlacesError("Unable to load address suggestions. Please try again.");
      } finally {
        setLoadingAddress(false);
      }
    },
    [apiKey, sessionToken],
  );

  const handleAddressChange = (value: string) => {
    setAddressInput(value);
    setAddressError("");
    setPlacesError("");

    setAddressFormatted("");
    setAddressPlaceId("");
    setAddressLatitude("");
    setAddressLongitude("");
    setPostalCode("");

    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      void searchAddress(value);
    }, 250);
  };

  const handleSelectPrediction = async (prediction: Prediction) => {
    if (!apiKey) {
      setPlacesError("Google Places is not configured.");
      return;
    }

    setLoadingAddress(true);
    setPlacesError("");

    try {
      const response = await fetch(
        `${PLACE_DETAILS_URL}/${encodeURIComponent(prediction.placeId)}?languageCode=en&regionCode=GB${
          sessionToken
            ? `&sessionToken=${encodeURIComponent(sessionToken)}`
            : ""
        }`,
        {
          method: "GET",
          headers: {
            "X-Goog-Api-Key": apiKey,
            "X-Goog-FieldMask": DETAILS_FIELDS,
          },
        },
      );

      if (!response.ok) throw new Error("Place details failed");

      const place = (await response.json()) as PlaceDetails;
      const components = place.addressComponents ?? [];
      const formatted = prediction.description || place.formattedAddress || "";
      const latitude = place.location?.latitude;
      const longitude = place.location?.longitude;
      const resolvedCity = resolveCity(components);
      const resolvedPostalCode = getComponent(components, "postal_code", true);

      if (latitude == null || longitude == null) {
        throw new Error("Place location missing");
      }

      setAddressInput(formatted);
      setAddressFormatted(formatted);
      setAddressPlaceId(prediction.placeId);
      setAddressLatitude(String(latitude));
      setAddressLongitude(String(longitude));
      setCity(resolvedCity);
      setPostalCode(resolvedPostalCode);
      setAddressError("");

      setPredictions([]);
      setDropdownOpen(false);
      setSessionToken("");
    } catch {
      setPlacesError(
        "Unable to load selected address details. Please choose again.",
      );
    } finally {
      setLoadingAddress(false);
    }
  };

  const handleSave = async () => {
    setFirstNameError("");
    setPhoneError("");
    setAddressError("");
    setSocialErrors({});
    setSaveError("");

    const normalizedFirstName = firstName.trim();
    const normalizedLastName = lastName.trim();
    const normalizedPhone = phone.trim();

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

    if (!addressPlaceId || !addressFormatted || !postalCode) {
      setAddressError("Please select your address from the suggestions.");
      return;
    }

    const parsedSocial = parseSocialLinks(social);
    if (!parsedSocial.success) {
      setSocialErrors(parsedSocial.errors);
      return;
    }

    setSaving(true);
    try {
      await api.patch("/users/me", {
        name: [normalizedFirstName, normalizedLastName].filter(Boolean).join(" "),
        phone: normalizedPhone,
        postalCode,
        postalArea: city || undefined,
        addressFormatted,
        addressPlaceId,
        addressLatitude,
        addressLongitude,
        socialLinks: parsedSocial.data,
      });

      onSave({
        firstName: normalizedFirstName,
        lastName: normalizedLastName,
        phone: normalizedPhone,
        addressFormatted,
        addressPlaceId,
        addressLatitude,
        addressLongitude,
        postalCode,
        city,
        socialLinks: parsedSocial.data,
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
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="relative bg-neutral-9 p-4 sm:p-6 w-full max-w-209.75 flex flex-col gap-4 my-auto"
        ref={wrapperRef}
      >
        <button
          onClick={onClose}
          className="absolute top-6 right-6 w-6 h-6 flex items-center justify-center bg-neutral-8 outline outline-neutral-6 hover:bg-neutral-7 transition-colors"
        >
          <X className="w-3.5 h-3.5 text-neutral-4" />
        </button>

        <h2 className="text-xl sm:text-[26px] font-semibold text-black leading-8">
          Profile editing
        </h2>

        <div
          className="bg-white p-4 sm:p-6 flex flex-col gap-6"
          style={{
            boxShadow: "0px 0px 3px rgba(182,182,182,0.30)",
            outline: "1px #EBEEF2 solid",
          }}
        >
          <div className="flex flex-col sm:flex-row gap-3">
            <Field
              label="First Name"
              icon={<User className="w-5 h-5" />}
              value={firstName}
              onChange={setFirstName}
              placeholder="First Name"
              error={firstNameError}
              required
            />
            <Field
              label="Last Name"
              icon={<User className="w-5 h-5" />}
              value={lastName}
              onChange={setLastName}
              placeholder="Last Name"
            />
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
              required
            />
            <Field
              label="Email Address"
              icon={<Mail className="w-5 h-5" />}
              value={initialEmail}
              placeholder="Email"
              readOnly
            />
          </div>

          <div className="flex flex-col gap-2">
            <div className="flex items-center">
              <span className="text-[11px] font-medium text-neutral-4 opacity-80">
                Business Address
              </span>
              <span className="text-[13px] font-semibold text-error opacity-80">*</span>
            </div>

            <div className="relative">
              <div
                className={`flex items-center gap-1 px-4 py-3.5 bg-white outline ${
                  addressError ? "outline-error" : "outline-neutral-8"
                }`}
              >
                <span className="text-neutral-2 opacity-40 shrink-0">
                  {loadingAddress ? (
                    <Search className="w-5 h-5 animate-pulse" />
                  ) : (
                    <MapPin className="w-5 h-5" />
                  )}
                </span>
                <input
                  type="text"
                  value={addressInput}
                  onChange={(event) => handleAddressChange(event.target.value)}
                  onFocus={() => predictions.length > 0 && setDropdownOpen(true)}
                  placeholder="Start typing your business address"
                  className="flex-1 text-[13px] text-black/50 bg-transparent focus:outline-none placeholder:text-black/50"
                />
              </div>

              {dropdownOpen && predictions.length > 0 && (
                <div className="absolute left-0 right-0 z-20 mt-0.5 max-h-50 overflow-y-auto border border-neutral-8 bg-white shadow-md">
                  {predictions.map((prediction) => (
                    <button
                      key={prediction.placeId}
                      type="button"
                      onMouseDown={(event) => event.preventDefault()}
                      onClick={() => {
                        void handleSelectPrediction(prediction);
                      }}
                      className="flex w-full items-center justify-between border-b border-neutral-8 px-4 py-3 text-left last:border-0 hover:bg-neutral-9 transition-colors"
                    >
                      <span className="text-[13px] font-semibold text-black">
                        {prediction.description}
                      </span>
                      <MapPin className="h-3.5 w-3.5 text-neutral-5" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {addressError && <p className="text-xs text-error">{addressError}</p>}
            {placesError && <p className="text-xs text-error">{placesError}</p>}
            {!addressError && !placesError && (
              <p className="text-xs text-neutral-5">
                Select from dropdown only. Free-text address is not accepted.
              </p>
            )}
          </div>

          <div className="flex flex-col gap-3">
            <span className="text-[11px] font-medium text-neutral-4 opacity-80">
              Website & Social Links
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {SOCIAL_PLATFORMS.map((p) => {
                const Icon = p.icon;
                return (
                  <Field
                    key={p.key}
                    label={p.label}
                    icon={<Icon className="w-5 h-5" />}
                    value={social[p.key]}
                    onChange={(value) => {
                      setSocial((s) => ({ ...s, [p.key]: value }));
                      if (socialErrors[p.key]) {
                        setSocialErrors((er) => ({ ...er, [p.key]: "" }));
                      }
                    }}
                    placeholder={p.placeholder}
                    error={socialErrors[p.key]}
                    type="url"
                  />
                );
              })}
            </div>
          </div>
        </div>

        <div className="flex flex-col items-end gap-2 w-full sm:w-83.75 sm:self-end">
          {saveError && <p className="text-xs text-error w-full text-right">{saveError}</p>}
          <div className="flex gap-2 w-full">
            <button
              onClick={onClose}
              disabled={saving}
              className="flex-1 py-3 px-6 text-sm text-primary border border-primary bg-white hover:bg-primary/5 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="flex-1 py-3 px-6 text-sm text-white bg-primary border border-primary hover:bg-primary/90 transition-colors disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
