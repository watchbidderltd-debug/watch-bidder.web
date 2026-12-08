"use client";

import Link from "next/link";
import { applyMarketingTheme } from "./theme";

export default function MarketingHeader() {
  // No React state for the theme — the sun/moon swap is pure CSS (the
  // `light:` variant), so there's nothing to keep in sync after mount.
  function toggleTheme() {
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    applyMarketingTheme(isLight ? "dark" : "light");
  }

  return (
    <header className="sticky top-0 z-20 border-b border-white/[0.06] bg-black/[0.86] backdrop-blur-[14px] light:border-[#153c78]/[0.08] light:bg-[#f7faff]/[0.88]">
      <div className="mx-auto flex max-w-[1120px] items-center justify-between gap-4 px-6 py-4">
        <Link
          href="/for-sellers"
          className="inline-flex items-center gap-[9px] text-[17px] font-semibold tracking-[0.01em] text-white light:text-[#12203c]"
        >
          <svg viewBox="0 0 16 16" className="h-[13px] w-[13px]" aria-hidden="true">
            <defs>
              <linearGradient id="brand-mark-gradient" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0" stopColor="#5E9FFF" />
                <stop offset="1" stopColor="#1F6FDD" />
              </linearGradient>
            </defs>
            <path d="M8 1.4 14.6 8 8 14.6 1.4 8z" fill="url(#brand-mark-gradient)" />
          </svg>
          Watch Bidder
        </Link>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={toggleTheme}
            aria-label="Switch colour scheme"
            title="Light / dark"
            className="flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.11] text-white transition-colors hover:border-primary light:border-[#153c78]/[0.14] light:text-[#12203c]"
          >
            <svg viewBox="0 0 24 24" className="h-4 w-4 light:hidden" fill="none" stroke="currentColor" strokeWidth="1.7">
              <circle cx="12" cy="12" r="4" />
              <path d="M12 2v2.5M12 19.5V22M2 12h2.5M19.5 12H22M4.9 4.9l1.8 1.8M17.3 17.3l1.8 1.8M4.9 19.1l1.8-1.8M17.3 6.7l1.8-1.8" />
            </svg>
            <svg viewBox="0 0 24 24" className="hidden h-4 w-4 light:block" fill="none" stroke="currentColor" strokeWidth="1.7">
              <path d="M20 13.5A8 8 0 1 1 10.5 4a6.5 6.5 0 0 0 9.5 9.5z" />
            </svg>
          </button>
          <a
            href={`${process.env.NEXT_PUBLIC_APP_URL}/signin`}
            className="rounded-full border border-white/[0.11] px-[18px] py-2 text-[13px] font-semibold text-white transition-colors hover:border-primary light:border-[#153c78]/[0.14] light:text-[#12203c]"
          >
            Sign in
          </a>
        </div>
      </div>
    </header>
  );
}
