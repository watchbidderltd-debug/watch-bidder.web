import Link from "next/link";
import type { ReactNode } from "react";

export function Eyebrow({ children }: { children: ReactNode }) {
  return (
    <p className="mb-[18px] text-[11px] font-semibold uppercase tracking-[0.16em] text-primary light:text-primary-deep">
      {children}
    </p>
  );
}

export function AccentWord({ children }: { children: ReactNode }) {
  return (
    <span className="bg-[linear-gradient(160deg,#5E9FFF_0%,#2984FF_55%,#1F6FDD_100%)] bg-clip-text text-transparent">
      {children}
    </span>
  );
}

export function Section({
  id,
  className = "",
  children,
}: {
  id?: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <section id={id} className={`px-6 py-14 md:py-20 lg:py-[110px] ${className}`}>
      <div className="mx-auto max-w-[1120px]">{children}</div>
    </section>
  );
}

export function SectionHead({
  eyebrow,
  title,
  lead,
}: {
  eyebrow: string;
  title: ReactNode;
  lead?: ReactNode;
}) {
  return (
    <div className="mb-10 md:mb-16">
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 className="max-w-[22ch] text-[clamp(30px,3.8vw,48px)] leading-[1.14] font-semibold text-white light:text-[#12203c]">
        {title}
      </h2>
      {lead && (
        <p className="mt-3.5 max-w-[56ch] text-[clamp(16px,1.35vw,19px)] leading-[1.65] text-neutral-6 light:text-[#54627e]">
          {lead}
        </p>
      )}
    </div>
  );
}

export function CtaButton({
  href,
  children,
  variant = "accent",
}: {
  href: string;
  children: ReactNode;
  variant?: "accent" | "ghost";
}) {
  const base =
    "group inline-flex items-center gap-[9px] rounded-full px-6 py-[14px] text-[15px] font-semibold tracking-[-0.005em] transition-all active:translate-y-px";
  const styles =
    variant === "accent"
      ? "bg-primary text-white hover:bg-primary-hover hover:shadow-[0_8px_24px_rgba(41,132,255,0.3)]"
      : "border border-white/[0.11] text-white hover:border-primary light:border-[#153c78]/[0.14] light:text-[#12203c]";
  return (
    <Link href={href} className={`${base} ${styles}`}>
      {children}
      <span className="transition-transform group-hover:translate-x-[3px]">→</span>
    </Link>
  );
}

export function InlineLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="group inline-flex items-center gap-[7px] text-[14px] font-semibold text-primary hover:text-primary-hover"
    >
      {children}
      <span className="transition-transform group-hover:translate-x-[3px]">→</span>
    </Link>
  );
}

export function Tile({
  icon,
  title,
  children,
  solid = false,
}: {
  icon: ReactNode;
  title: string;
  children: ReactNode;
  solid?: boolean;
}) {
  return (
    <article className="rounded-[14px] border border-white/[0.06] bg-[color-mix(in_oklch,var(--color-black)_86%,white)] p-[26px] transition-all hover:-translate-y-0.5 hover:border-primary/45 light:border-[#5E9FFF]/30 light:bg-white light:shadow-[0_14px_34px_-22px_rgba(41,132,255,0.38)]">
      <div
        className={
          solid
            ? "mb-5 flex h-[38px] w-[38px] items-center justify-center rounded-[10px] bg-primary text-white"
            : "mb-5 flex h-[38px] w-[38px] items-center justify-center rounded-[10px] border border-primary/55 text-primary"
        }
      >
        {icon}
      </div>
      <h3 className="mb-2.5 text-[clamp(18px,1.5vw,21px)] font-semibold text-white light:text-[#12203c]">
        {title}
      </h3>
      <p className="text-[13.5px] leading-[1.65] text-neutral-6 light:text-[#54627e]">{children}</p>
    </article>
  );
}

export function HowItWorksStep({
  no,
  title,
  meta,
  children,
}: {
  no: string;
  title: string;
  meta: string;
  children: ReactNode;
}) {
  return (
    <article className="grid grid-cols-[44px_1fr] items-baseline gap-5 border-b border-white/[0.11] py-6 transition-colors hover:bg-gradient-to-r hover:from-primary/[0.06] hover:to-transparent sm:grid-cols-[72px_1fr] md:grid-cols-[110px_1fr_auto] md:gap-8 md:py-[34px] light:border-[#153c78]/[0.14]">
      <span className="bg-[linear-gradient(160deg,#5E9FFF_0%,#2984FF_55%,#1F6FDD_100%)] bg-clip-text text-[clamp(30px,3vw,40px)] leading-none font-semibold text-transparent">
        {no}
      </span>
      <div>
        <h3 className="mb-[9px] text-[clamp(19px,1.7vw,23px)] font-semibold text-white light:text-[#12203c]">
          {title}
        </h3>
        <p className="max-w-[60ch] text-[14.5px] leading-[1.7] text-neutral-6 light:text-[#54627e]">
          {children}
        </p>
      </div>
      <span className="hidden whitespace-nowrap pt-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-primary md:block">
        {meta}
      </span>
    </article>
  );
}
