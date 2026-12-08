import Link from "next/link";

export default function MarketingFooter({
  active,
}: {
  active: "sellers" | "dealers";
}) {
  const crossLink =
    active === "sellers"
      ? { href: "/for-dealers", label: "For dealers" }
      : { href: "/for-sellers", label: "For sellers" };

  return (
    <footer className="border-t border-white/[0.06] px-6 py-11 pb-10 text-[12.5px] text-neutral-5 light:border-[#153c78]/[0.08]">
      <div className="mx-auto max-w-[1120px]">
        <div className="mb-[22px] flex flex-wrap items-center justify-between gap-x-10 gap-y-5">
          <p className="m-0 inline-flex items-center gap-2 text-[13px] font-semibold text-white light:text-[#12203c]">
            <svg viewBox="0 0 16 16" className="h-[11px] w-[11px]" aria-hidden="true">
              <path d="M8 1.4 14.6 8 8 14.6 1.4 8z" fill="var(--color-primary)" />
            </svg>
            Watch Bidder
          </p>
          <nav className="flex flex-wrap gap-x-8 gap-y-2">
            <Link href="/terms" className="transition-colors hover:text-white light:hover:text-[#12203c]">
              Terms
            </Link>
            <Link href="/privacy" className="transition-colors hover:text-white light:hover:text-[#12203c]">
              Privacy
            </Link>
            <Link href="/cookies" className="transition-colors hover:text-white light:hover:text-[#12203c]">
              Cookies
            </Link>
            <Link href="/contact" className="transition-colors hover:text-white light:hover:text-[#12203c]">
              Contact support
            </Link>
            <Link
              href={crossLink.href}
              className="transition-colors hover:text-white light:hover:text-[#12203c]"
            >
              {crossLink.label}
            </Link>
          </nav>
        </div>
        <p className="max-w-[60ch] leading-[1.7]">
          Watch Bidder Ltd · Registered in England &amp; Wales · Company no. 00000000
        </p>
      </div>
    </footer>
  );
}
