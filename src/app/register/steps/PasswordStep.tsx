"use client";

import { useState } from "react";
import { z } from "zod";
import { Lock, Eye, EyeOff } from "lucide-react";
import { passwordSchema } from "@/lib/validations/register";

const inputBase =
  "w-full rounded-lg border bg-white py-3 pl-11 pr-11 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary";

interface Props {
  password: string;
  confirmPassword: string;
  onChange: (field: "password" | "confirmPassword", value: string) => void;
  onNext: () => void;
}

export default function PasswordStep({ password, confirmPassword, onChange, onNext }: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [touched, setTouched] = useState({ password: false, confirmPassword: false });

  const touch = (field: keyof typeof touched) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const result = passwordSchema.safeParse({ password, confirmPassword });
  const fieldErrors = result.success ? {} : z.flattenError(result.error).fieldErrors;
  const fieldError = (field: "password" | "confirmPassword") =>
    touched[field] ? (fieldErrors[field]?.[0] ?? "") : "";

  const passwordError = fieldError("password");
  const confirmError = fieldError("confirmPassword");

  const handleContinue = () => {
    setTouched({ password: true, confirmPassword: true });
    if (!result.success) return;
    onNext();
  };

  return (
    // password-step: password + confirm password fields
    <div className="password-step space-y-4">

      {/* password-step__password */}
      <div className="password-step__field password-step__field--password">
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Password <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5" size={18} />
          <input
            type={showPassword ? "text" : "password"}
            value={password}
            onChange={(e) => onChange("password", e.target.value)}
            onBlur={() => touch("password")}
            placeholder="Create a strong password"
            className={`${inputBase} ${passwordError ? "border-error" : "border-neutral-7"}`}
          />
          <button
            type="button"
            onClick={() => setShowPassword((v) => !v)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-5 hover:text-neutral-3"
            tabIndex={-1}
          >
            {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {passwordError ? (
          <p className="mt-1 text-xs text-error">{passwordError}</p>
        ) : (
          <p className="mt-1.5 text-xs text-neutral-5">
            At least 8 characters with a mix of letters and numbers.
          </p>
        )}
      </div>

      {/* password-step__confirm */}
      <div className="password-step__field password-step__field--confirm">
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Confirm Password <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5" size={18} />
          <input
            type={showConfirm ? "text" : "password"}
            value={confirmPassword}
            onChange={(e) => onChange("confirmPassword", e.target.value)}
            onBlur={() => touch("confirmPassword")}
            placeholder="Re-enter your password"
            className={`${inputBase} ${confirmError ? "border-error" : "border-neutral-7"}`}
          />
          <button
            type="button"
            onClick={() => setShowConfirm((v) => !v)}
            className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-5 hover:text-neutral-3"
            tabIndex={-1}
          >
            {showConfirm ? <EyeOff size={18} /> : <Eye size={18} />}
          </button>
        </div>
        {confirmError && <p className="mt-1 text-xs text-error">{confirmError}</p>}
      </div>

      {/* password-step__continue-btn */}
      <button
        onClick={handleContinue}
        className="password-step__continue-btn mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 transition-colors"
      >
        Continue
      </button>

    </div>
  );
}
