import type { Metadata } from "next";
import MarketingHeader from "@/components/marketing/MarketingHeader";
import MarketingFooter from "@/components/marketing/MarketingFooter";
import { Eyebrow, Section } from "@/components/marketing/ui";

export const metadata: Metadata = {
  title: "Contact · Watch Bidder",
  description: "Get in touch with the Watch Bidder support team.",
};

export default function ContactPage() {
  return (
    <div className="flex min-h-screen flex-col bg-black text-white light:bg-[radial-gradient(1100px_640px_at_12%_-8%,rgba(41,132,255,0.12),transparent_62%),radial-gradient(900px_560px_at_108%_8%,rgba(94,159,255,0.1),transparent_55%),linear-gradient(180deg,#eaf1fb_0%,#f0f6ff_46%,#e3ecf9_100%)] light:text-[#12203c]">
      <MarketingHeader />

      <main className="flex-1">
        <Section className="py-20 md:py-28">
          <div className="mx-auto max-w-[560px] text-center">
            <Eyebrow>Contact</Eyebrow>
            <h1 className="text-[clamp(32px,4.4vw,52px)] leading-[1.1] font-semibold tracking-[-0.02em]">
              Get in touch.
            </h1>
            <p className="mt-5 text-[15px] leading-[1.7] text-neutral-6 light:text-[#54627e]">
              Question about a listing, a bid, or your account? Our team usually replies
              within one working day.
            </p>

            <a
              href="mailto:info@watch-bidder.com"
              className="mt-9 inline-flex items-center gap-[9px] rounded-full bg-primary px-6 py-[14px] text-[15px] font-semibold text-white transition-all hover:bg-primary-hover"
            >
              info@watch-bidder.com
            </a>

            <p className="mt-8 text-[13px] text-neutral-6 light:text-[#54627e]">
              Already have an account? Sign in and use the support option in your dashboard
              for faster, account-specific help.
            </p>
          </div>
        </Section>
      </main>

      <MarketingFooter active="sellers" />
    </div>
  );
}
