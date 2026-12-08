"use client";

import { useState } from "react";
import Link from "next/link";
import { Mail, ArrowLeft } from "lucide-react";
import { authClient } from "@/lib/auth-client";

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");

  const handleSend = async () => {
    if (!email) return;
    setLoading(true);
    setError("");
    const { error } = await authClient.requestPasswordReset({
      email,
      redirectTo: `${process.env.NEXT_PUBLIC_APP_URL}/reset-password`,
    });
    setLoading(false);
    if (error) {
      setError("Something went wrong. Please try again.");
      return;
    }
    setSent(true);
  };

  return (
    <div className="flex flex-col md:flex-row min-h-screen font-montserrat">

      {/* Left panel — dark decorative, matches signin */}
      <div
        className="relative hidden md:flex w-[48%] flex-shrink-0 flex-col items-center justify-center overflow-hidden"
        style={{ backgroundColor: "#111023" }}
      >
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 40px)",
          }}
        />
        <div className="relative z-10 flex flex-col items-center px-16">
          <div className="mb-12 flex h-64 w-64 items-center justify-center rounded-full border border-white/10 bg-white/5">
            <span className="text-[100px]">⌚</span>
          </div>
          <h2 className="mb-4 text-center text-[32px] font-semibold text-white">
            Welcome back to Watch Bidder.
          </h2>
          {/* white/70 not grey — same hue, reduced contrast per Refactoring UI */}
          <p className="text-center text-base text-white/70">
            The world&apos;s most exclusive watch marketplace.
          </p>
        </div>
      </div>

      {/* Right panel — form */}
      <div className="flex flex-1 items-center justify-center bg-white px-6 py-8 md:px-8 md:py-0">
        <div className="w-full max-w-[440px]">

          {!sent ? (
            <>
              {/* Heading: large + semibold = primary hierarchy */}
              <h1 className="mb-2 text-2xl md:text-[41px] md:leading-tight font-semibold text-black">
                Reset Password
              </h1>
              {/* Subtitle: smaller + neutral-4 = de-emphasized secondary */}
              <p className="mb-8 text-base md:text-lg font-normal text-neutral-4">
                Enter your email to receive a reset link
              </p>

              <div className="mb-6">
                <label className="mb-1.5 block text-sm font-medium text-neutral-1">
                  Email<span className="text-error">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5" size={18} />
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => { setEmail(e.target.value); setError(""); }}
                    onKeyDown={(e) => e.key === "Enter" && handleSend()}
                    placeholder="you@example.com"
                    className="w-full rounded-lg border border-neutral-7 bg-white py-3 pl-11 pr-4 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary"
                  />
                </div>
              </div>

              {error && (
                <p className="mb-4 rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
                  {error}
                </p>
              )}

              {/* Primary CTA — full weight, stands out */}
              <button
                onClick={handleSend}
                disabled={loading || !email}
                className="mb-6 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white transition-colors hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading ? "Sending…" : "Send Reset Link"}
              </button>

              {/* Back link — neutral-3, de-emphasized so button dominates */}
              <Link
                href="/signin"
                className="flex items-center justify-center gap-2 text-sm font-medium text-neutral-3 transition-colors hover:text-black"
              >
                <ArrowLeft size={16} />
                Back to Sign In
              </Link>
            </>
          ) : (
            <div className="text-center">
              {/* bg-primary-10 icon circle — matches POC success state */}
              <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-full bg-primary-10">
                <Mail className="text-primary" size={28} />
              </div>
              <h1 className="mb-2 text-2xl md:text-[41px] md:leading-tight font-semibold text-black">
                Check Your Email
              </h1>
              <p className="mb-8 text-base md:text-lg font-normal text-neutral-4">
                We&apos;ve sent a password reset link to{" "}
                {/* Bold email inline — label+value combined, no separate label needed */}
                <span className="font-medium text-black">{email}</span>
              </p>
              <Link
                href="/signin"
                className="flex items-center justify-center gap-2 text-sm font-medium text-primary hover:underline"
              >
                <ArrowLeft size={16} />
                Back to Sign In
              </Link>
            </div>
          )}

        </div>
      </div>

    </div>
  );
}
