"use client";

import { useState, Suspense } from "react";
import Link from "next/link";
import { Lock, Eye, EyeOff, ArrowLeft } from "lucide-react";
import { useSearchParams, useRouter } from "next/navigation";
import { authClient } from "@/lib/auth-client";

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const token = searchParams.get("token") ?? "";
  const linkError = searchParams.get("error");

  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  if (linkError === "INVALID_TOKEN" || !token) {
    return (
      <div className="text-center">
        <p className="text-sm text-error mb-4">
          {linkError === "INVALID_TOKEN"
            ? "This reset link has expired or already been used."
            : "Invalid reset link."}
        </p>
        <Link href="/forgot-password" className="text-sm font-medium text-primary hover:underline">
          Request a new one
        </Link>
      </div>
    );
  }

  const handleSubmit = async () => {
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    setLoading(true);
    setError("");
    const { error } = await authClient.resetPassword({ newPassword: password, token });
    setLoading(false);
    if (error) {
      setError("Link expired or invalid. Request a new one.");
      return;
    }
    router.push("/signin?reset=1");
  };

  return (
    <>
      <h1 className="text-2xl font-semibold text-black mb-2">Set new password</h1>
      <p className="text-sm text-neutral-4 mb-8">Must be at least 8 characters.</p>

      <div className="space-y-4">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-neutral-1">
            New Password
          </label>
          <div className="relative">
            <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5" size={18} />
            <input
              type={show ? "text" : "password"}
              value={password}
              onChange={(e) => { setPassword(e.target.value); setError(""); }}
              onKeyDown={(e) => e.key === "Enter" && handleSubmit()}
              placeholder="New password"
              className="w-full rounded-lg border border-neutral-7 bg-white py-3 pl-11 pr-11 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary"
            />
            <button
              type="button"
              onClick={() => setShow((v) => !v)}
              className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-5 hover:text-neutral-3"
              tabIndex={-1}
            >
              {show ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        {error && (
          <p className="rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
            {error}
          </p>
        )}

        <button
          onClick={handleSubmit}
          disabled={loading || !password}
          className="w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
        >
          {loading ? "Saving…" : "Reset Password"}
        </button>
      </div>
    </>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="min-h-screen bg-neutral-9 font-montserrat flex items-center justify-center px-4">
      <div className="w-full max-w-[440px] bg-white rounded-2xl p-8 shadow-sm border border-neutral-8">
        <Link
          href="/signin"
          className="flex items-center gap-2 text-sm text-neutral-4 hover:text-black transition-colors mb-8"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to sign in
        </Link>
        <Suspense>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </div>
  );
}

