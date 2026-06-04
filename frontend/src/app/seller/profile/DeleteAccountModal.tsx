"use client";

import { useState } from "react";
import { X } from "lucide-react";

interface Props {
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

// Maps a failed DELETE /users/me into a user-facing message. A 409 means the
// account is blocked from deletion by active deals; anything else is generic.
export function deleteAccountErrorMessage(err: unknown): string {
  const response = (err as { response?: { status?: number; data?: { reasons?: string[]; message?: string } } })?.response;
  if (response?.status === 409) {
    const reasons = response.data?.reasons ?? [];
    const hasTx = reasons.includes("active_transaction");
    const hasAuction = reasons.includes("active_auction");
    if (hasTx && hasAuction)
      return "You have an active transaction and an active auction. Complete or cancel them before deleting your account.";
    if (hasTx)
      return "You have an active transaction. Complete or cancel it before deleting your account.";
    if (hasAuction)
      return "You have an active auction. Close it before deleting your account.";
    return response.data?.message ?? "Could not delete account. Please try again.";
  }
  return "Could not delete account. Please try again.";
}

export default function DeleteAccountModal({ onConfirm, onClose }: Props) {
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");

  const handleConfirm = async () => {
    setDeleting(true);
    setError("");
    try {
      await onConfirm();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not delete account. Please try again.");
      setDeleting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-[rgba(17,16,35,0.70)] flex items-start sm:items-center justify-center p-4 overflow-y-auto"
      onClick={(e) => { if (e.target === e.currentTarget) onClose(); }}
    >
      <div className="relative bg-[#F6F8FA] p-6 w-full max-w-[839px] flex flex-col items-end gap-4 my-auto">

        {/* close */}
        <button
          onClick={onClose}
          className="absolute top-6 right-6 w-6 h-6 flex items-center justify-center bg-[#EBEEF2] outline outline-2 outline-[#A5ABB3] hover:bg-neutral-7 transition-colors"
        >
          <X className="w-3 h-3 text-neutral-4" />
        </button>

        <h2 className="self-stretch text-xl sm:text-[26px] font-semibold text-[#111023] leading-8">Delete Account</h2>

        {/* white card */}
        <div
          className="self-stretch bg-white p-6 flex flex-col items-center justify-center gap-2.5 text-center min-h-[264px]"
          style={{ boxShadow: "0px 0px 3px rgba(182,182,182,0.30)", outline: "1px #EBEEF2 solid" }}
        >
          {/* info icon */}
          <div className="w-14 h-14 rounded-full flex items-center justify-center text-primary text-4xl font-bold leading-none"
            style={{ background: "rgba(41,132,255,0.30)", outline: "2px #2984FF solid" }}>
            i
          </div>

          <p className="text-lg font-semibold text-[#2C3A4B] leading-5">
            Are you sure you want to delete your account?
          </p>
          <p className="text-[11px] text-[#74777F] opacity-80">
            Removing your account and all associated data cannot be undone.
          </p>

          {error && <p className="text-sm font-semibold text-error mt-1">{error}</p>}
        </div>

        {/* footer — w-389, gap-4 */}
        <div className="flex gap-4 w-full sm:w-[389px]">
          <button
            onClick={onClose}
            disabled={deleting}
            className="flex-1 py-[10px] px-[18px] text-base text-primary outline outline-1 outline-primary bg-white hover:bg-primary/5 transition-colors disabled:opacity-50"
          >
            No
          </button>
          <button
            onClick={handleConfirm}
            disabled={deleting}
            className="flex-1 py-[10px] px-[18px] text-base text-white bg-primary hover:bg-primary/90 transition-colors disabled:opacity-50"
          >
            {deleting ? "Deleting…" : "Yes"}
          </button>
        </div>

      </div>
    </div>
  );
}
