"use client";

import { useState, useRef, useEffect } from "react";
import { X, User, Phone, Mail, MapPin, Camera } from "lucide-react";
import { UK_POSTCODES } from "@/lib/uk-postcodes";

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
}: {
  label: string;
  icon: React.ReactNode;
  value: string;
  onChange?: (v: string) => void;
  placeholder: string;
  type?: string;
  readOnly?: boolean;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-2 flex-1">
      <div className="flex items-center">
        <span className="text-[11px] font-medium text-neutral-4 opacity-80">{label}</span>
        <span className="text-[13px] font-semibold text-error opacity-80">*</span>
      </div>
      <div className={`flex items-center gap-1 px-4 py-[14px] bg-white outline outline-1 ${error ? "outline-error" : "outline-neutral-8"} ${readOnly ? "opacity-60" : ""}`}>
        <span className="text-neutral-2 opacity-40 flex-shrink-0">{icon}</span>
        <input
          type={type}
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
  const [phone, setPhone] = useState(initialPhone);

  // postcode picker state
  const [searchQuery, setSearchQuery] = useState(initialPostalCode);
  const [postalCode, setPostalCode] = useState(initialPostalCode);
  const [postalArea, setPostalArea] = useState(initialPostalArea);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node))
        setDropdownOpen(false);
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
    if (value !== postalCode) {
      setPostalCode("");
      setPostalArea("");
    }
  };

  const handleSelect = (code: string, area: string) => {
    setSearchQuery(code);
    setPostalCode(code);
    setPostalArea(area);
    setDropdownOpen(false);
  };

  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState("");
  const [phoneError, setPhoneError] = useState("");

  const handleSave = async () => {
    setPhoneError("");
    setSaveError("");

    if (phone && !/^\+44\s?\d{2,5}\s?\d{3,4}\s?\d{3,4}$/.test(phone)) {
      setPhoneError("Please enter a valid UK number in international format (e.g. +44 7700 900000).");
      return;
    }

    setSaving(true);
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL}/users/me`, {
        method: "PATCH",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: [firstName, lastName].filter(Boolean).join(" "),
          phone: phone || undefined,
          postalCode: postalCode || undefined,
          postalArea: postalArea || undefined,
        }),
      });
      if (!res.ok) throw new Error("Failed to save");
      onSave({ firstName, lastName, phone, postalCode, postalArea });
      onClose();
    } catch {
      setSaveError("Could not save changes. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    // modal backdrop
    <div
      className="fixed inset-0 z-50 bg-black/40 flex items-start sm:items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      {/* modal panel */}
      <div className="relative bg-neutral-9 p-4 sm:p-6 w-full max-w-[839px] flex flex-col gap-4 my-auto">

        {/* close button */}
        <button
          onClick={onClose}
          className="absolute top-6 right-6 w-6 h-6 flex items-center justify-center bg-neutral-8 outline outline-1 outline-neutral-6 hover:bg-neutral-7 transition-colors"
        >
          <X className="w-3.5 h-3.5 text-neutral-4" />
        </button>

        {/* title */}
        <h2 className="text-xl sm:text-[26px] font-semibold text-black leading-8">Profile editing</h2>

        {/* white card */}
        <div
          className="bg-white p-4 sm:p-6 flex flex-col items-center gap-4 sm:gap-6"
          style={{ boxShadow: "0px 0px 3px rgba(182,182,182,0.30)", outline: "1px #EBEEF2 solid" }}
        >
          {/* avatar with camera button */}
          <div className="relative flex-shrink-0">
            <div className="w-20 h-20 sm:w-[120px] sm:h-[120px] rounded-full bg-[#D9D9D9] border border-neutral-9 flex items-center justify-center overflow-hidden">
              <User className="w-8 h-8 sm:w-12 sm:h-12 text-neutral-5" />
            </div>
            <button className="absolute bottom-0 right-0 w-8 h-8 sm:w-10 sm:h-10 bg-primary rounded-full flex items-center justify-center outline-2 outline-white hover:bg-primary/90 transition-colors">
              <Camera className="w-3.5 h-3.5 sm:w-4 sm:h-4 text-white" />
            </button>
          </div>

          {/* fields */}
          <div className="w-full flex flex-col gap-6">
            {/* row 1: first + last name */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Field
                label="First Name"
                icon={<User className="w-5 h-5" />}
                value={firstName}
                onChange={setFirstName}
                placeholder="First Name"
              />
              <Field
                label="Last Name"
                icon={<User className="w-5 h-5" />}
                value={lastName}
                onChange={setLastName}
                placeholder="Last Name"
              />
            </div>

            {/* row 2: phone + email */}
            <div className="flex flex-col sm:flex-row gap-3">
              <Field
                label="Phone number"
                icon={<Phone className="w-5 h-5" />}
                value={phone}
                onChange={setPhone}
                placeholder="Phone number"
                error={phoneError}
                type="tel"
              />
              <Field
                label="Email Address"
                icon={<Mail className="w-5 h-5" />}
                value={initialEmail}
                placeholder="Email"
                readOnly
              />
            </div>

            {/* row 3: location full width — searchable postcode picker */}
            <div className="flex flex-col gap-2 flex-1" ref={wrapperRef}>
              <div className="flex items-center">
                <span className="text-[11px] font-medium text-neutral-4 opacity-80">Location</span>
                <span className="text-[13px] font-semibold text-error opacity-80">*</span>
              </div>
              <div className="relative">
                <div className="flex items-center gap-1 px-4 py-[14px] bg-white outline outline-1 outline-neutral-8">
                  <span className="text-neutral-2 opacity-40 flex-shrink-0"><MapPin className="w-5 h-5" /></span>
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => handleSearchChange(e.target.value)}
                    onFocus={() => searchQuery && setDropdownOpen(true)}
                    placeholder="Start typing a UK postcode…"
                    className="flex-1 text-[13px] text-black/50 bg-transparent focus:outline-none placeholder:text-black/50"
                  />
                </div>
                {dropdownOpen && filtered.length > 0 && (
                  <div className="absolute left-0 right-0 z-20 mt-0.5 max-h-[200px] overflow-y-auto border border-neutral-8 bg-white shadow-md">
                    {filtered.map((pc) => (
                      <button
                        key={pc.code}
                        type="button"
                        onMouseDown={(e) => e.preventDefault()}
                        onClick={() => handleSelect(pc.code, pc.area)}
                        className="flex w-full items-center justify-between border-b border-neutral-8 px-4 py-3 text-left last:border-0 hover:bg-neutral-9 transition-colors"
                      >
                        <div>
                          <span className="text-[13px] font-semibold text-black">{pc.code}</span>
                          <span className="ml-2 text-xs text-neutral-5">{pc.area}</span>
                        </div>
                        <MapPin className="h-3.5 w-3.5 text-neutral-5" />
                      </button>
                    ))}
                  </div>
                )}
              </div>
              {postalCode && postalArea && (
                <p className="text-xs text-neutral-4">{postalArea}</p>
              )}
            </div>
          </div>
        </div>

        {/* footer */}
        <div className="flex flex-col items-end gap-2 w-full sm:w-[335px] sm:self-end">
          {saveError && (
            <p className="text-xs text-error w-full text-right">{saveError}</p>
          )}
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
