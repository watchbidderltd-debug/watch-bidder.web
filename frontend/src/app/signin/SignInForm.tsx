"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Mail, Lock, Eye, EyeOff } from "lucide-react";
import { signIn, signOut } from "@/lib/auth-client";
import { safeNext } from "@/lib/navigation";
import { z } from "zod";

const signInSchema = z.object({
  email: z.string().email("Please enter a valid email address"),
  password: z.string().min(1, "Password is required"),
});

const input = (error: boolean) =>
  `w-full rounded-lg border bg-white py-3 pl-11 pr-4 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary ${
    error ? "border-error" : "border-neutral-7"
  }`;

export default function SignInForm() {
  const router = useRouter();
  const nextParam = useSearchParams().get("next");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [touched, setTouched] = useState({ email: false, password: false });
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  const touch = (field: keyof typeof touched) =>
    setTouched((prev) => ({ ...prev, [field]: true }));

  const result = signInSchema.safeParse({ email, password });
  const fieldErrors = result.success ? {} : z.flattenError(result.error).fieldErrors;
  const fieldError = (field: "email" | "password") =>
    touched[field] ? (fieldErrors[field]?.[0] ?? "") : "";

  const emailError = fieldError("email");
  const passwordError = fieldError("password");

  const handleSubmit = async () => {
    setTouched({ email: true, password: true });
    if (!result.success) return;

    setLoading(true);
    setServerError("");

    try {
      const { data, error } = await signIn.email({ email, password });

      if (error) {
        setServerError("Invalid email or password.");
        setLoading(false);
        return;
      }

      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const user = data?.user as any;
      const role = user?.role as string | undefined;
      const registrationStep = user?.registrationStep as string | undefined;

      // Incomplete registration — resume where they left off
      if (registrationStep) {
        router.push('/register');
        return;
      }

      if (role === 'admin') {
        router.push(safeNext(nextParam, 'admin') ?? '/admin/dashboard');
      } else if (role === 'dealer_pending') {
        router.push('/register/pending-approval');
      } else if (role === 'dealer') {
        router.push(safeNext(nextParam, 'dealer') ?? '/dealer/dashboard');
      } else if (role === 'dealer_rejected') {
        await signOut();
        router.push('/register/application-status');
      } else if (role === 'dealer_suspended' || role === 'seller_suspended') {
        await signOut();
        setServerError(
          'Your account is suspended. Please contact info@watch-bidder.com.',
        );
        setLoading(false);
        return;
      } else if (role === 'seller') {
        router.push(safeNext(nextParam, 'seller') ?? '/seller/dashboard');
      } else {
        // Unknown/null role — account exists but registration incomplete
        router.push('/register');
      }
    } catch {
      setServerError("Something went wrong. Please try again.");
      setLoading(false);
    }
  };

  return (
    // signin-layout: two-column split (decorative left + form right)
    <div className="signin-layout flex flex-col md:flex-row min-h-screen font-montserrat">

      {/* ── SIGNIN LEFT PANEL ── decorative dark side */}
      <div
        className="signin-left-panel relative hidden md:flex w-[48%] shrink-0 flex-col items-center justify-center overflow-hidden"
        style={{ backgroundColor: "#111023" }}
      >
        {/* signin-left-panel__grid-overlay */}
        <div
          className="signin-left-panel__grid-overlay pointer-events-none absolute inset-0"
          style={{
            backgroundImage:
              "repeating-linear-gradient(135deg, rgba(255,255,255,0.03) 0px, rgba(255,255,255,0.03) 1px, transparent 1px, transparent 40px)",
          }}
        />
        <div className="signin-left-panel__content relative z-10 flex flex-col items-center px-16">
          <div className="signin-left-panel__watch-icon mb-12 flex h-64 w-64 items-center justify-center rounded-full border border-white/10 bg-white/5">
            <span className="text-[100px]">⌚</span>
          </div>
          <h2 className="mb-4 text-center text-[32px] font-semibold text-white">
            Welcome back to Watch Bidder.
          </h2>
          <p className="text-center text-base text-white/70">
            The world&apos;s most exclusive watch marketplace.
          </p>
        </div>
      </div>
      {/* ── /SIGNIN LEFT PANEL ── */}

      {/* ── SIGNIN RIGHT PANEL ── form side */}
      <div className="signin-right-panel flex flex-1 flex-col items-center justify-center bg-white px-6 py-12 md:px-8">
        <div className="signin-form-card w-full max-w-110">

          {/* signin-form-card__heading */}
          <h1 className="signin-form-card__heading mb-2 text-2xl md:text-[41px] md:leading-tight font-semibold text-black">
            Welcome Back
          </h1>
          <p className="signin-form-card__subtitle mb-8 text-sm md:text-lg text-neutral-4">
            Enter your email and password to sign in
          </p>

          <div className="signin-form-card__fields space-y-4">

            {/* signin-form-card__email */}
            <div className="signin-form-card__field signin-form-card__field--email">
              <label className="mb-1.5 block text-sm font-medium text-neutral-1">
                Email Address
              </label>
              <div className="relative">
                <Mail className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5" size={18} />
                <input
                  type="email"
                  value={email}
                  onChange={(e) => { setEmail(e.target.value); setServerError(""); }}
                  onBlur={() => touch("email")}
                  placeholder="you@example.com"
                  className={`${input(!!emailError)} pr-4`}
                />
              </div>
              {emailError && <p className="mt-1 text-xs text-error">{emailError}</p>}
            </div>

            {/* signin-form-card__password */}
            <div className="signin-form-card__field signin-form-card__field--password">
              <label className="mb-1.5 block text-sm font-medium text-neutral-1">
                Password
              </label>
              <div className="relative">
                <Lock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5" size={18} />
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => { setPassword(e.target.value); setServerError(""); }}
                  onBlur={() => touch("password")}
                  placeholder="Your password"
                  className={`w-full rounded-lg border bg-white py-3 pl-11 pr-11 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary ${
                    passwordError ? "border-error" : "border-neutral-7"
                  }`}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="absolute right-3.5 top-1/2 -translate-y-1/2 text-neutral-5 hover:text-neutral-3"
                  tabIndex={-1}
                >
                  {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
              </div>
              {passwordError && <p className="mt-1 text-xs text-error">{passwordError}</p>}
            </div>

            {/* signin-form-card__forgot-link */}
            <div className="signin-form-card__forgot-link text-right">
              <Link href="/forgot-password" className="text-sm font-medium text-primary hover:underline">
                Forgot your password?
              </Link>
            </div>

            {/* signin-form-card__server-error */}
            {serverError && (
              <p className="signin-form-card__server-error rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
                {serverError}
              </p>
            )}

            {/* signin-form-card__submit-btn */}
            <button
              onClick={handleSubmit}
              disabled={loading}
              className="signin-form-card__submit-btn w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? "Signing in…" : "Sign In"}
            </button>

          </div>

          {/* signin-form-card__register-link */}
          <div className="signin-form-card__register-link mt-6 flex items-center justify-center gap-2 text-sm">
            <span className="text-neutral-4">Don&apos;t have an account?</span>
            <Link href="/register" className="font-medium text-primary hover:underline">
              Create account
            </Link>
          </div>

        </div>
      </div>
      {/* ── /SIGNIN RIGHT PANEL ── */}

    </div>
  );
}
