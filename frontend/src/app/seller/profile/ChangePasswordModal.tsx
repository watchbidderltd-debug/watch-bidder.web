"use client";

import { useState } from "react";
import { X, Lock } from "lucide-react";
import { authClient } from "@/lib/auth-client";

interface Props {
  onClose: () => void;
}

function PasswordField({
  label,
  value,
  onChange,
  placeholder,
  error,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  error?: string;
}) {
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center">
        <span className="text-[11px] font-medium text-neutral-4 opacity-80">{label}</span>
        <span className="text-[13px] font-semibold text-error opacity-80">*</span>
      </div>
      <div className={`flex items-center gap-1 px-4 py-[14px] bg-white outline outline-1 ${error ? "outline-error" : "outline-neutral-8"}`}>
        <span className="text-neutral-2 opacity-40 flex-shrink-0">
          <Lock className="w-5 h-5" />
        </span>
        <input
          type="password"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="flex-1 text-[13px] text-black/50 bg-transparent focus:outline-none placeholder:text-black/50"
        />
      </div>
      {error && <p className="text-xs text-error">{error}</p>}
    </div>
  );
}

export default function ChangePasswordModal({ onClose }: Props) {
  const [current, setCurrent] = useState("");
  const [newPass, setNewPass] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<{ current?: string; newPass?: string; confirm?: string }>({});
  const [apiError, setApiError] = useState("");
  const [success, setSuccess] = useState(false);

  const handleSave = async () => {
    setFieldErrors({});
    setApiError("");

    const errors: typeof fieldErrors = {};
    if (!current) errors.current = "Current password is required.";

    if (!newPass) {
      errors.newPass = "New password is required.";
    } else if (newPass.length < 8) {
      errors.newPass = "Password must be at least 8 characters.";
    } else if (!/[a-zA-Z]/.test(newPass)) {
      errors.newPass = "Password must contain at least one letter.";
    } else if (!/[0-9]/.test(newPass)) {
      errors.newPass = "Password must contain at least one number.";
    }

    if (!confirm) {
      errors.confirm = "Please confirm your new password.";
    } else if (newPass !== confirm) {
      errors.confirm = "Passwords don't match.";
    }

    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      return;
    }

    setSaving(true);
    const { error: err } = await authClient.changePassword({
      currentPassword: current,
      newPassword: newPass,
      revokeOtherSessions: false,
    });
    setSaving(false);

    if (err) {
      const msg = err.message?.toLowerCase() ?? "";
      const isInvalidPassword = msg.includes("invalid") || msg.includes("incorrect") || msg.includes("wrong");
      setApiError(isInvalidPassword ? "Invalid password." : "Something went wrong. Please try again.");
    } else {
      setSuccess(true);
      setTimeout(onClose, 1200);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[rgba(17,16,35,0.70)] flex items-start sm:items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="relative bg-[#F6F8FA] p-4 sm:p-6 w-full max-w-[839px] flex flex-col gap-4 my-auto">

        {/* close */}
        <button
          onClick={onClose}
          className="absolute top-6 right-6 w-6 h-6 flex items-center justify-center bg-neutral-8 outline outline-1 outline-neutral-6 hover:bg-neutral-7 transition-colors"
        >
          <X className="w-3.5 h-3.5 text-neutral-4" />
        </button>

        {/* title */}
        <h2 className="text-xl sm:text-[26px] font-semibold text-[#111023] leading-8">Change Password</h2>

        {/* white card */}
        <div
          className="bg-white p-4 sm:p-6 flex flex-col gap-6"
          style={{ boxShadow: "0px 0px 3px rgba(182,182,182,0.30)", outline: "1px #EBEEF2 solid" }}
        >
          <PasswordField label="Current password" value={current} onChange={setCurrent} placeholder="Current password" error={fieldErrors.current} />
          <div className="flex flex-col gap-1">
            <PasswordField label="New password" value={newPass} onChange={setNewPass} placeholder="New password" error={fieldErrors.newPass} />
            <p className="text-xs text-neutral-5">At least 8 characters with letters and numbers.</p>
          </div>
          <PasswordField label="Confirm new password" value={confirm} onChange={setConfirm} placeholder="Confirm new password" error={fieldErrors.confirm} />
        </div>

        {apiError && <p className="text-sm font-semibold text-error">{apiError}</p>}
        {success && <p className="text-sm font-semibold text-success">Password changed!</p>}

        {/* footer */}
        <div className="flex justify-end w-full sm:w-[335px] sm:self-end">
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
