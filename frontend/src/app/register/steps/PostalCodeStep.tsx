"use client";

import { useState, useRef, useEffect } from "react";
import { Search, MapPin } from "lucide-react";

const UK_POSTCODES = [
  { code: "SW1A 1AA", area: "Westminster, London" },
  { code: "SW1A 2AA", area: "Buckingham Palace, London" },
  { code: "EC1A 1BB", area: "City of London" },
  { code: "EC2A 1NT", area: "Shoreditch, London" },
  { code: "W1D 3SE", area: "Soho, London" },
  { code: "WC2N 5DU", area: "Charing Cross, London" },
  { code: "E1 6AN", area: "Whitechapel, London" },
  { code: "SE1 7PB", area: "South Bank, London" },
  { code: "N1 9GU", area: "Islington, London" },
  { code: "NW1 4NR", area: "Camden, London" },
  { code: "M1 1AE", area: "Manchester" },
  { code: "M2 5DB", area: "Manchester City Centre" },
  { code: "B1 1BB", area: "Birmingham" },
  { code: "LS1 1UR", area: "Leeds" },
  { code: "EH1 1YZ", area: "Edinburgh" },
  { code: "EH2 2ER", area: "Edinburgh New Town" },
  { code: "G1 1XQ", area: "Glasgow" },
  { code: "CF10 1EP", area: "Cardiff" },
  { code: "BS1 1HT", area: "Bristol" },
  { code: "L1 8JQ", area: "Liverpool" },
  { code: "OX1 1DP", area: "Oxford" },
  { code: "CB2 1TN", area: "Cambridge" },
  { code: "BN1 1AE", area: "Brighton" },
  { code: "BA1 1SU", area: "Bath" },
  { code: "YO1 9QR", area: "York" },
];

interface Props {
  postalCode: string;
  postalArea: string;
  onChange: (field: "postalCode" | "postalArea", value: string) => void;
  onNext: () => void;
}

export default function PostalCodeStep({ postalCode, postalArea, onChange, onNext }: Props) {
  // searchQuery drives the input display; postalCode (from parent) is the confirmed selection
  const [searchQuery, setSearchQuery] = useState(postalCode);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [touched, setTouched] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const filtered = searchQuery.length >= 1
    ? UK_POSTCODES.filter(
        (p) =>
          p.code.toUpperCase().startsWith(searchQuery.toUpperCase()) ||
          p.area.toUpperCase().includes(searchQuery.toUpperCase())
      ).slice(0, 6)
    : [];

  const handleSearchChange = (value: string) => {
    setSearchQuery(value);
    setDropdownOpen(true);
    // Typing after a selection clears the confirmed value
    if (value !== postalCode) {
      onChange("postalCode", "");
      onChange("postalArea", "");
    }
  };

  const handleSelect = (code: string, area: string) => {
    setSearchQuery(code);
    onChange("postalCode", code);
    onChange("postalArea", area);
    setDropdownOpen(false);
  };

  const handleContinue = () => {
    setTouched(true);
    if (!postalCode) return;
    onNext();
  };

  const hasError = touched && !postalCode;

  return (
    // postal-code-step: searchable postcode dropdown (selection only — no free-text)
    <div className="postal-code-step space-y-4">

      {/* postal-code-step__search-field */}
      <div className="postal-code-step__search-field" ref={wrapperRef}>
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Postal Code <span className="text-error">*</span>
        </label>

        {/* postal-code-step__input-wrapper */}
        <div className="postal-code-step__input-wrapper relative">
          <Search
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
            size={18}
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearchChange(e.target.value)}
            onFocus={() => searchQuery && setDropdownOpen(true)}
            placeholder="Start typing a UK postcode…"
            className={`w-full rounded-lg border bg-white py-3 pl-11 pr-4 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary ${
              hasError ? "border-error" : "border-neutral-7"
            }`}
          />

          {/* postal-code-step__dropdown */}
          {dropdownOpen && filtered.length > 0 && (
            <div className="postal-code-step__dropdown absolute left-0 right-0 z-20 mt-1 max-h-[240px] overflow-y-auto rounded-lg border border-neutral-7 bg-white shadow-lg">
              {filtered.map((pc) => (
                <button
                  key={pc.code}
                  type="button"
                  onMouseDown={(e) => e.preventDefault()} // prevent input blur before click
                  onClick={() => handleSelect(pc.code, pc.area)}
                  className="postal-code-step__dropdown-item flex w-full items-center justify-between border-b border-neutral-8 px-4 py-3 text-left last:border-0 hover:bg-neutral-9 transition-colors"
                >
                  <div>
                    <span className="text-sm font-semibold text-black">{pc.code}</span>
                    <span className="ml-2 text-xs text-neutral-5">{pc.area}</span>
                  </div>
                  <MapPin className="h-3.5 w-3.5 text-neutral-5" />
                </button>
              ))}
            </div>
          )}
        </div>

        {hasError && (
          <p className="mt-1 text-xs text-error">Please select a postal code from the list</p>
        )}
        {!postalCode && !hasError && (
          <p className="mt-2 text-xs text-neutral-5">
            We use your postcode to connect you with nearby dealers.
          </p>
        )}
      </div>

      {/* postal-code-step__selected-badge: shown after selection */}
      {postalCode && postalArea && (
        <div className="postal-code-step__selected-badge flex items-center gap-2 rounded-lg bg-success/10 px-4 py-2.5 text-success">
          <MapPin className="h-4 w-4 flex-shrink-0" />
          <div>
            <p className="text-sm font-semibold">{postalCode}</p>
            <p className="text-xs">{postalArea}</p>
          </div>
        </div>
      )}

      {/* postal-code-step__continue-btn */}
      <button
        onClick={handleContinue}
        disabled={!postalCode}
        className="postal-code-step__continue-btn mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        Continue
      </button>

    </div>
  );
}
