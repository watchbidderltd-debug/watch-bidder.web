import type { Metadata } from "next";
import MarketingHeader from "@/components/marketing/MarketingHeader";
import MarketingFooter from "@/components/marketing/MarketingFooter";
import SoldRail from "@/components/marketing/SoldRail";
import ExplainerVideo from "@/components/marketing/ExplainerVideo";
import {
  AccentWord,
  CtaButton,
  Eyebrow,
  HowItWorksStep,
  InlineLink,
  Section,
  SectionHead,
  Tile,
} from "@/components/marketing/ui";

export const metadata: Metadata = {
  title: "Sell your watch · Watch Bidder",
  description:
    "Upload one photo, get an indicative valuation, then let vetted UK dealers compete for it.",
};

const HOW_IT_WORKS = [
  {
    no: "01",
    title: "Upload a photo",
    meta: "Under a minute",
    body: "We identify the brand, model and reference number. Correct anything we get wrong.",
  },
  {
    no: "02",
    title: "Get an indicative range",
    meta: "Before you commit",
    body: "An AI estimate from your watch's details and condition — before you commit to anything.",
  },
  {
    no: "03",
    title: "Dealers bid blind",
    meta: "15 min to 6 hr",
    body: "Your watch goes out to vetted dealers. Each submits one best offer without seeing what anyone else has bid.",
  },
  {
    no: "04",
    title: "Accept the best offer, or none",
    meta: "On your terms",
    body: "You see the top three bids when the auction closes. Take one, or walk away.",
  },
];

const WHY_LUVORE = [
  {
    title: "Dealers are vetted",
    body: "Business details and documents verified by our team before any dealer can bid. No self-serve signup.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M12 3l7 2.5V11c0 4.5-3 8-7 10-4-2-7-5.5-7-10V5.5L12 3z" />
        <path d="M9 11.5l2.2 2.2L15.5 9.5" />
      </svg>
    ),
  },
  {
    title: "Bids are sealed",
    body: "Nobody sees another dealer's offer, so each one leads with the most the watch is worth to them — not just a little more than the last bid.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
        <rect x="5" y="11" width="14" height="10" rx="2" />
        <path d="M8 11V8a4 4 0 0 1 8 0v3" />
        <circle cx="12" cy="16" r="1.4" />
      </svg>
    ),
  },
  {
    title: "You set the terms",
    body: "Run the auction from 15 minutes to 6 hours, choose how far dealers can be, and add a guide price if you like.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
        <circle cx="12" cy="12" r="8.5" />
        <path d="M12 7v5l3 2" />
      </svg>
    ),
  },
  {
    title: "Free until you sell",
    body: "Listing is free and you're never obliged to accept a bid. We only take a fee when a deal goes through.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.6">
        <path d="M15 4h3a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1h-3" />
        <path d="M10 7l5 5-5 5M15 12H4" />
      </svg>
    ),
  },
];

const FEES = [
  { name: "List your watch", value: "Free", accent: false },
  { name: "Get an indicative valuation", value: "Free", accent: false },
  { name: "Run the auction & receive bids", value: "Free", accent: false },
  { name: "Accept a bid and complete the sale", value: "Small success fee*", accent: true },
];

const BRANDS = ["Rolex", "Omega", "Patek Philippe", "Audemars Piguet", "Cartier"];

export default function ForSellersPage() {
  return (
    <div className="bg-black text-white light:bg-[radial-gradient(1100px_640px_at_12%_-8%,rgba(41,132,255,0.12),transparent_62%),radial-gradient(900px_560px_at_108%_8%,rgba(94,159,255,0.1),transparent_55%),linear-gradient(180deg,#eaf1fb_0%,#f0f6ff_46%,#e3ecf9_100%)] light:text-[#12203c]">
      <MarketingHeader />

      <main>
        <section className="relative flex items-center overflow-hidden bg-black py-24 md:py-32 light:bg-[#eaf1fb]">
          <div className="absolute inset-0 hidden md:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/marketing/seller-hero-bg.png"
              alt="Luxury watch hero"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-[linear-gradient(96deg,var(--color-black)_8%,color-mix(in_oklch,var(--color-black)_84%,transparent)_42%,color-mix(in_oklch,var(--color-black)_38%,transparent)_68%,transparent_88%),linear-gradient(180deg,color-mix(in_oklch,var(--color-black)_58%,transparent)_0%,transparent_32%,transparent_72%,color-mix(in_oklch,var(--color-black)_82%,transparent)_100%)] light:bg-[radial-gradient(900px_680px_at_100%_100%,#eaf1fb_0%,color-mix(in_oklch,#eaf1fb_70%,transparent)_55%,transparent_88%),linear-gradient(96deg,#eaf1fb_8%,color-mix(in_oklch,#eaf1fb_88%,transparent)_42%,color-mix(in_oklch,#eaf1fb_50%,transparent)_68%,transparent_88%),linear-gradient(180deg,color-mix(in_oklch,#eaf1fb_55%,transparent)_0%,transparent_32%,transparent_72%,color-mix(in_oklch,#eaf1fb_78%,transparent)_100%)]" />
          </div>
          <div className="relative z-[2] w-full px-6">
            <div className="mx-auto max-w-[1120px]">
              <div className="max-w-[640px]">
                <Eyebrow>Vetted UK dealers · One photo · One auction</Eyebrow>
                <h1 className="text-[clamp(40px,5vw,68px)] leading-[1.05] tracking-[-0.02em] font-semibold text-white light:text-[#12203c]">
                  Find out what your watch is actually <AccentWord>worth</AccentWord>.
                </h1>
                <p className="mt-7 max-w-[56ch] text-[clamp(16px,1.35vw,19px)] leading-[1.65] text-neutral-9 light:text-[#54627e]">
                  Upload one photo and tell us its condition. Get an indicative valuation in under a
                  minute. Then let vetted UK
                  dealers compete for it.
                </p>
                <div className="mt-10">
                  <CtaButton href="/sell">Upload a photo of your watch</CtaButton>
                </div>
                <p className="mt-4 text-[12.5px] tracking-[0.01em] text-neutral-6 light:text-[#54627e]">
                  <span className="mx-[7px] text-primary">◆</span>Free
                  <span className="mx-[7px] text-primary">·</span>No account needed for a valuation
                </p>
              </div>
            </div>
          </div>
        </section>

        <SoldRail />

        <Section id="how-it-works">
          <SectionHead eyebrow="How it works" title="Four steps, and most of it happens while you wait." />
          <div className="border-t border-white/[0.11] light:border-[#153c78]/[0.14]">
            {HOW_IT_WORKS.map((step) => (
              <HowItWorksStep key={step.no} no={step.no} title={step.title} meta={step.meta}>
                {step.body}
              </HowItWorksStep>
            ))}
          </div>
        </Section>

        <Section className="relative overflow-hidden bg-[#090914] light:bg-[linear-gradient(180deg,#fff_0%,#f7faff_55%,#eaf1fb_100%)]">
          <div className="grid items-center gap-10 md:grid-cols-[1.25fr_0.9fr] md:gap-16">
            <ExplainerVideo />
            <div>
              <Eyebrow>In 60 seconds</Eyebrow>
              <h2 className="text-[clamp(30px,3.8vw,48px)] leading-[1.14] font-semibold text-white light:text-[#12203c]">
                See how it works.
              </h2>
              <p className="mt-4.5 max-w-[44ch] text-[clamp(16px,1.35vw,19px)] leading-[1.65] text-neutral-6 light:text-[#54627e]">
                Upload a photo, get a valuation, then let dealers compete for it — watch the whole
                journey.
              </p>
            </div>
          </div>
        </Section>

        <Section>
          <SectionHead eyebrow="Why Watch Bidder" title="Vetted dealers. Sealed bids. Your terms." />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {WHY_LUVORE.map((tile) => (
              <Tile key={tile.title} icon={tile.icon} title={tile.title}>
                {tile.body}
              </Tile>
            ))}
          </div>
        </Section>

        <Section>
          <div className="grid gap-10 md:grid-cols-[1fr_1.1fr] md:gap-16">
            <div>
              <Eyebrow>Fees &amp; process</Eyebrow>
              <h2 className="text-[clamp(30px,3.8vw,48px)] leading-[1.14] font-semibold text-white light:text-[#12203c]">
                What it costs
              </h2>
              <p className="mt-5 max-w-[56ch] text-[clamp(16px,1.35vw,19px)] leading-[1.65] text-neutral-6 light:text-[#54627e]">
                No listing fee, no account fee, and no obligation. Watch Bidder earns its money only when
                you actually sell.
              </p>
            </div>
            <div className="rounded-[20px] border border-white/[0.06] bg-[color-mix(in_oklch,var(--color-black)_86%,white)] px-6 py-2 shadow-[0_18px_44px_-26px_rgba(0,0,0,0.45)] light:border-[#5E9FFF]/30 light:bg-white">
              {FEES.map((fee, i) => (
                <div
                  key={fee.name}
                  className={`flex items-center justify-between gap-5 py-[18px] ${
                    i < FEES.length - 1 ? "border-b border-white/[0.06] light:border-[#5E9FFF]/24" : ""
                  }`}
                >
                  <span className="text-[14.5px] font-medium text-white light:text-[#12203c]">
                    {fee.name}
                  </span>
                  <span
                    className={
                      fee.accent
                        ? "whitespace-nowrap bg-[linear-gradient(160deg,#5E9FFF_0%,#2984FF_55%,#1F6FDD_100%)] bg-clip-text text-[13px] font-semibold text-transparent"
                        : "whitespace-nowrap text-[13px] font-semibold text-white light:text-[#12203c]"
                    }
                  >
                    {fee.value}
                  </span>
                </div>
              ))}
              <p className="mb-5 mt-4 text-[12.5px] leading-[1.65] text-neutral-6 light:text-[#54627e]">
                *Shown clearly before you accept, and you can still walk away. Dealers pay their own
                side.
              </p>
            </div>
          </div>
        </Section>

        <Section className="relative overflow-hidden bg-[radial-gradient(860px_360px_at_50%_100%,rgba(41,132,255,0.12),transparent_72%),#090914] text-center light:bg-[linear-gradient(180deg,#fff_0%,#f7faff_55%,#eaf1fb_100%)]">
          <Eyebrow>What you can sell</Eyebrow>
          <h2 className="text-[clamp(30px,3.8vw,48px)] leading-[1.14] font-semibold text-white light:text-[#12203c]">
            What we take
          </h2>
          <p className="mx-auto mt-6.5 max-w-[46ch] text-[clamp(16px,1.35vw,19px)] leading-[1.7] text-neutral-6 light:text-[#54627e]">
            Luxury watches from recognised makers — Rolex, Omega, Patek Philippe, Audemars Piguet,
            Cartier and comparable brands. Any condition, with or without box and papers.
          </p>
          <div className="mx-auto my-10 flex max-w-[900px] flex-wrap justify-center gap-x-8 gap-y-3">
            {BRANDS.map((brand) => (
              <span
                key={brand}
                className="text-[clamp(19px,2.1vw,25px)] font-semibold tracking-[0.01em] text-white/80 light:text-[#12203c]/80"
              >
                {brand}
              </span>
            ))}
          </div>
          <InlineLink href="/sell">
            Not sure whether yours qualifies? Upload a photo and find out
          </InlineLink>
        </Section>

        <Section>
          <div className="relative overflow-hidden rounded-[28px] bg-[color-mix(in_oklch,var(--color-black)_86%,white)] px-6 py-14 text-center md:px-16 md:py-24 light:border light:border-[#5E9FFF]/30 light:bg-[#f7faff] light:shadow-[0_18px_44px_-26px_rgba(41,132,255,0.4)]">
            <div className="absolute inset-0 z-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marketing/cta-watch.jpg" alt="" className="h-full w-full object-cover opacity-35 light:opacity-25" />
              <div className="absolute inset-0 bg-[radial-gradient(620px_340px_at_50%_46%,color-mix(in_oklch,var(--color-black)_74%,transparent)_0%,color-mix(in_oklch,var(--color-black)_32%,transparent)_58%,color-mix(in_oklch,var(--color-black)_6%,transparent)_100%)] light:bg-[radial-gradient(620px_340px_at_50%_46%,color-mix(in_oklch,white_15%,transparent)_0%,color-mix(in_oklch,#f7faff_65%,transparent)_58%,color-mix(in_oklch,#f7faff_95%,transparent)_100%)]" />
            </div>
            <div className="relative z-[1]">
              <Eyebrow>Ready when you are</Eyebrow>
              <h2 className="text-[clamp(40px,5.4vw,72px)] leading-[1.06] font-semibold text-white light:text-[#12203c]">
                See what it&rsquo;s <AccentWord>worth</AccentWord>.
              </h2>
              <p className="mx-auto mt-6 max-w-[44ch] text-[clamp(16px,1.35vw,19px)] leading-[1.65] text-neutral-9 light:text-[#54627e]">
                One photo. No account needed.
              </p>
              <div className="mt-9 flex justify-center">
                <CtaButton href="/sell">Upload a photo</CtaButton>
              </div>
            </div>
          </div>
        </Section>
      </main>

      <MarketingFooter active="sellers" />
    </div>
  );
}
