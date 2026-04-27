"use client";

import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { Lock, Eye, EyeOff, Loader2 } from 'lucide-react';
import { passwordSchema, type PasswordValues } from '@/lib/validations/register';

const inputBase =
  'w-full rounded-lg border bg-white py-3 pl-11 pr-11 text-sm text-black outline-none transition-colors placeholder:text-neutral-5 focus:border-primary focus:ring-1 focus:ring-primary';

interface Props {
  defaultValues?: PasswordValues;
  loading?: boolean;
  serverError?: string;
  onComplete: (values: PasswordValues) => void;
}

export default function PasswordStep({
  defaultValues = { password: '', confirmPassword: '' },
  loading = false,
  serverError,
  onComplete,
}: Props) {
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<PasswordValues>({
    resolver: zodResolver(passwordSchema),
    defaultValues,
  });

  return (
    // password-step: password + confirm password fields
    <form
      className="password-step space-y-4"
      onSubmit={handleSubmit(onComplete)}
      noValidate
    >
      {/* password-step__password */}
      <div className="password-step__field password-step__field--password">
        <label className="mb-1.5 block text-sm font-medium text-neutral-1">
          Password <span className="text-error">*</span>
        </label>
        <div className="relative">
          <Lock
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
            size={18}
          />
          <input
            type={showPassword ? 'text' : 'password'}
            placeholder="Create a strong password"
            className={`${inputBase} ${errors.password ? 'border-error' : 'border-neutral-7'}`}
            {...register('password')}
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
        {errors.password ? (
          <p className="mt-1 text-xs text-error">{errors.password.message}</p>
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
          <Lock
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-neutral-5"
            size={18}
          />
          <input
            type={showConfirm ? 'text' : 'password'}
            placeholder="Re-enter your password"
            className={`${inputBase} ${errors.confirmPassword ? 'border-error' : 'border-neutral-7'}`}
            {...register('confirmPassword')}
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
        {errors.confirmPassword && (
          <p className="mt-1 text-xs text-error">
            {errors.confirmPassword.message}
          </p>
        )}
      </div>

      {/* password-step__server-error */}
      {serverError && (
        <p className="rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
          {serverError}
        </p>
      )}

      {/* password-step__continue-btn */}
      <button
        type="submit"
        disabled={loading}
        className="password-step__continue-btn mt-2 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-60 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2"
      >
        {loading && <Loader2 size={16} className="animate-spin" />}
        {loading ? 'Creating account…' : 'Continue'}
      </button>
    </form>
  );
}
