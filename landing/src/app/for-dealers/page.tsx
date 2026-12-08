import type { Metadata } from "next";
import MarketingHeader from "@/components/marketing/MarketingHeader";
import MarketingFooter from "@/components/marketing/MarketingFooter";
import { CtaButton, Eyebrow, HowItWorksStep, Section, SectionHead, Tile } from "@/components/marketing/ui";

export const metadata: Metadata = {
  title: "For dealers · Watch Bidder",
  description:
    "Motivated private sellers, one best offer, no haggling. Apply to join the UK dealer network.",
};

const HOW_IT_WORKS = [
  { no: "01", title: "Apply", meta: "Day one", body: "Business details and verification documents." },
  {
    no: "02",
    title: "Get verified",
    meta: "Two working days",
    body: "Our team reviews every application before approval.",
  },
  {
    no: "03",
    title: "Bid",
    meta: "Live",
    body: "Live auctions from private sellers. One blind maximum bid.",
  },
  {
    no: "04",
    title: "Complete the deal",
    meta: "Your terms",
    body: "Win it, message the seller, settle it between you.",
  },
];

const INCLUDED = [
  {
    title: "Live auction feed",
    body: "Every open auction, filterable by brand, model, price and time remaining.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 7h10M4 12h10M4 17h10" />
        <path d="M17 6l4 4-4 4" />
      </svg>
    ),
  },
  {
    title: "Matched notifications",
    body: "Get told the moment a relevant auction opens near you.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M18 9a6 6 0 1 0-12 0c0 5-2 6-2 6h16s-2-1-2-6" />
        <path d="M10 20a2.5 2.5 0 0 0 4 0" />
      </svg>
    ),
  },
  {
    title: "Your inventory, online",
    body: "List your stock with photos, asking price and availability.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 8l8-4 8 4v8l-8 4-8-4V8z" />
        <path d="M4 8l8 4 8-4" />
        <path d="M12 12v8" />
      </svg>
    ),
  },
  {
    title: "Wishlist across the trade",
    body: "Save pieces from other dealers' inventory.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M20.8 5.7a4.8 4.8 0 0 0-6.8 0L12 7.8l-2-2.1a4.8 4.8 0 1 0-6.8 6.8l2 2L12 21l6.8-6.5 2-2a4.8 4.8 0 0 0 0-6.8z" />
      </svg>
    ),
  },
  {
    title: "Direct offers",
    body: "Make an offer on another dealer's stock. Agree the price here, settle it your way.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M8 13l-4 4M4 17l-1 4 4-1" />
        <path d="M8 13L21 3M13 13l-2 4M8 8l4 2" />
      </svg>
    ),
  },
  {
    title: "The directory",
    body: "Find dealers by city on the map, and see who you're dealing with before you deal.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 21s-7-5.3-7-11a7 7 0 1 1 14 0c0 5.7-7 11-7 11z" />
        <circle cx="12" cy="10" r="2.6" />
      </svg>
    ),
  },
  {
    title: "Your profile",
    body: "Business details, website, Trustpilot and Instagram in one place.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="4" />
        <path d="M4 21a8 8 0 0 1 16 0" />
      </svg>
    ),
  },
  {
    title: "Reputation that travels",
    body: "Completed deals, reviews and peer vouches, all on your profile.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.9L12 16.7l-5.2 2.5 1-5.9L3.5 9.2l5.9-.9L12 3z" />
      </svg>
    ),
  },
];

const VETTING = [
  {
    title: "Verified on the way in",
    body: "Business details and documents reviewed by our team. No self-serve signup.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.9L12 16.7l-5.2 2.5 1-5.9L3.5 9.2l5.9-.9L12 3z" />
        <path d="M9.2 12l2 2 3.6-3.8" />
      </svg>
    ),
  },
  {
    title: "Scored on completion",
    body: "Your reliability is based on the deals you finish, not the ones you win.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 20V9M10 20V4M16 20v-8M22 20H2" />
      </svg>
    ),
  },
  {
    title: "Vouched by peers",
    body: "Established dealers can vouch for others — and carry the risk if it goes wrong.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="9" cy="8" r="3.4" />
        <path d="M3 20a6 6 0 0 1 12 0" />
        <circle cx="17.5" cy="9.5" r="2.4" />
        <path d="M15.5 14.2A4.8 4.8 0 0 1 21 20" />
      </svg>
    ),
  },
  {
    title: "Disputes get resolved",
    body: "Raise a dispute and an administrator reviews it with the full history in front of them.",
    icon: (
      <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l7 3v5c0 4.6-3 8.6-7 10-4-1.4-7-5.4-7-10V6l7-3z" />
        <path d="M9 12l2 2 4-4" />
      </svg>
    ),
  },
];

const FAQ = [
  { q: "Who can join?", a: "UK-based professional watch dealers with a registered business." },
  {
    q: "What do I need to apply?",
    a: "Your business details, a UK business address, and verification documents.",
  },
  { q: "How long does approval take?", a: "Most applications are reviewed within two working days." },
  {
    q: "What does it cost?",
    a: "Membership is £XX a month, plus 2% on watches you win at auction. Applying is free.",
  },
  {
    q: "Can I see what other dealers have bid?",
    a: "No. Every auction is blind. You submit one maximum bid and nobody sees anyone else's, including you.",
  },
];

export default function ForDealersPage() {
  return (
    <div className="bg-black text-white light:bg-[radial-gradient(1100px_640px_at_12%_-8%,rgba(41,132,255,0.12),transparent_62%),radial-gradient(900px_560px_at_108%_8%,rgba(94,159,255,0.1),transparent_55%),linear-gradient(180deg,#eaf1fb,#e3ecf9)] light:text-[#12203c]">
      <MarketingHeader />

      <main>
        <section className="relative flex min-h-[70vh] items-center overflow-hidden bg-black py-24 md:py-32 light:bg-[#eaf1fb]">
          <div className="absolute inset-0 hidden md:block">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/marketing/dealer-hero-bg.png"
              alt="Luxury watch hero"
              className="h-full w-full object-cover"
            />
            <div className="absolute inset-0 bg-[linear-gradient(100deg,var(--color-black)_8%,color-mix(in_oklch,var(--color-black)_82%,transparent)_40%,transparent_70%),linear-gradient(180deg,color-mix(in_oklch,var(--color-black)_55%,transparent)_0%,transparent_30%,transparent_74%,var(--color-black)_100%)] light:bg-[radial-gradient(900px_680px_at_100%_100%,#eaf1fb_0%,color-mix(in_oklch,#eaf1fb_70%,transparent)_55%,transparent_88%),linear-gradient(100deg,#eaf1fb_8%,color-mix(in_oklch,#eaf1fb_86%,transparent)_40%,transparent_70%),linear-gradient(180deg,color-mix(in_oklch,#eaf1fb_52%,transparent)_0%,transparent_30%,transparent_74%,#eaf1fb_100%)]" />
          </div>
          <div className="relative z-[1] w-full px-6">
            <div className="mx-auto max-w-[1120px]">
              <div className="max-w-[640px]">
                <Eyebrow>Dealer network</Eyebrow>
                <h1 className="max-w-[16ch] text-[clamp(40px,5.4vw,72px)] leading-[1.06] font-semibold text-white light:text-[#12203c]">
                  Stock from sellers who actually want to sell
                </h1>
                <p className="mt-6.5 max-w-[52ch] text-[clamp(16px,1.35vw,19px)] leading-[1.65] text-neutral-9 light:text-[#54627e]">
                  Motivated private sellers, one best offer, no haggling. Apply to join the UK dealer
                  network.
                </p>
                <div className="mt-10">
                  <CtaButton href={`${process.env.NEXT_PUBLIC_APP_URL}/register?role=dealer`}>Apply to join</CtaButton>
                </div>
              </div>
            </div>
          </div>
        </section>

        <Section id="how-it-works">
          <SectionHead eyebrow="How it works" title="Four steps to your first deal" />
          <div className="border-t border-white/[0.11] light:border-[#153c78]/[0.14]">
            {HOW_IT_WORKS.map((step) => (
              <HowItWorksStep key={step.no} no={step.no} title={step.title} meta={step.meta}>
                {step.body}
              </HowItWorksStep>
            ))}
          </div>
        </Section>

        <Section>
          <SectionHead eyebrow="What you get" title="What's included" />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {INCLUDED.map((tile) => (
              <Tile key={tile.title} icon={tile.icon} title={tile.title}>
                {tile.body}
              </Tile>
            ))}
          </div>
        </Section>

        <Section className="relative overflow-hidden bg-[radial-gradient(860px_360px_at_50%_100%,rgba(41,132,255,0.12),transparent_72%),#090914] light:bg-[linear-gradient(180deg,#fff_0%,#f7faff_55%,#eaf1fb_100%)]">
          <div className="grid items-stretch gap-10 md:grid-cols-[1.05fr_0.95fr] md:gap-16">
            <div>
              <Eyebrow>The community angle</Eyebrow>
              <h2 className="text-[clamp(30px,3.6vw,44px)] leading-[1.16] font-semibold text-white light:text-[#12203c]">
                The trade deserves better than a WhatsApp group
              </h2>
              <div className="mt-6 max-w-[44ch] space-y-4.5 text-[clamp(16px,1.35vw,19px)] leading-[1.7] text-neutral-6 light:text-[#54627e]">
                <p>
                  Most dealing still happens in group chats. No record, no recourse, and no way to
                  know who you&rsquo;re dealing with until it&rsquo;s too late.
                </p>
                <p>
                  This is the same trade with standards attached: members verified on the way in, a
                  reputation that means something, and a dispute process with someone to appeal to.
                </p>
              </div>
            </div>
            <div className="overflow-hidden rounded-[20px]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/marketing/dealer-community.jpg"
                alt="A watchmaker's workbench"
                loading="lazy"
                className="h-full w-full rounded-[20px] object-cover object-bottom"
              />
            </div>
          </div>
        </Section>

        <Section>
          <SectionHead eyebrow="Vetting and standards" title="Why the badge means something" />
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {VETTING.map((tile) => (
              <Tile key={tile.title} icon={tile.icon} title={tile.title} solid>
                {tile.body}
              </Tile>
            ))}
          </div>
        </Section>

        <Section id="apply">
          <SectionHead eyebrow="FAQ + apply" title="Questions" />
          <div className="border-t border-white/[0.11] light:border-[#153c78]/[0.14]">
            {FAQ.map((row) => (
              <div
                key={row.q}
                className="grid grid-cols-1 gap-2 border-b border-white/[0.11] py-6.5 md:grid-cols-[minmax(240px,38%)_1fr] md:items-baseline md:gap-8 light:border-[#153c78]/[0.14]"
              >
                <h3 className="max-w-[30ch] text-[15px] font-semibold text-white light:text-[#12203c]">
                  {row.q}
                </h3>
                <p className="max-w-[62ch] text-[14.5px] leading-[1.7] text-neutral-6 light:text-[#54627e]">
                  {row.a}
                </p>
              </div>
            ))}
          </div>
        </Section>

        <Section>
          <div className="relative overflow-hidden rounded-[28px] bg-[color-mix(in_oklch,var(--color-black)_86%,white)] px-6 py-14 text-center md:px-16 md:py-24 light:border light:border-[#5E9FFF]/30 light:bg-[#f7faff] light:shadow-[0_18px_44px_-26px_rgba(41,132,255,0.4)]">
            <div className="absolute inset-0 z-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/marketing/dealer-cta.jpg" alt="" className="h-full w-full object-cover opacity-35 light:opacity-25" />
              <div className="absolute inset-0 bg-[radial-gradient(620px_340px_at_50%_46%,color-mix(in_oklch,var(--color-black)_74%,transparent)_0%,color-mix(in_oklch,var(--color-black)_32%,transparent)_58%,color-mix(in_oklch,var(--color-black)_6%,transparent)_100%)] light:bg-[radial-gradient(620px_340px_at_50%_46%,color-mix(in_oklch,white_15%,transparent)_0%,color-mix(in_oklch,#f7faff_65%,transparent)_58%,color-mix(in_oklch,#f7faff_95%,transparent)_100%)]" />
            </div>
            <div className="relative z-[1]">
              <Eyebrow>Ready when you are</Eyebrow>
              <h2 className="text-[clamp(40px,5.4vw,72px)] leading-[1.06] font-semibold text-white light:text-[#12203c]">
                Apply to join
              </h2>
              <p className="mx-auto mt-6 max-w-[44ch] text-[clamp(16px,1.35vw,19px)] leading-[1.65] text-neutral-9 light:text-[#54627e]">
                Business details and verification documents. Most applications reviewed within two
                working days.
              </p>
              <div className="mt-9 flex justify-center">
                <CtaButton href={`${process.env.NEXT_PUBLIC_APP_URL}/register?role=dealer`}>Apply to join</CtaButton>
              </div>
            </div>
          </div>
        </Section>
      </main>

      <MarketingFooter active="dealers" />
    </div>
  );
}
