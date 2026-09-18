import type { ReactNode } from "react";
import MarketingHeader from "./MarketingHeader";
import MarketingFooter from "./MarketingFooter";

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10 first:mt-0">
      <h2 className="text-lg font-semibold text-white light:text-[#12203c] mb-3">{title}</h2>
      <div className="space-y-4 text-[15px] leading-[1.75] text-neutral-6 light:text-[#54627e]">
        {children}
      </div>
    </section>
  );
}

export default function LegalLayout({
  title,
  updated,
  children,
}: {
  title: string;
  updated: string;
  children: ReactNode;
}) {
  return (
    <div className="flex min-h-screen flex-col bg-black text-white light:bg-[radial-gradient(1100px_640px_at_12%_-8%,rgba(41,132,255,0.12),transparent_62%),radial-gradient(900px_560px_at_108%_8%,rgba(94,159,255,0.1),transparent_55%),linear-gradient(180deg,#eaf1fb_0%,#f0f6ff_46%,#e3ecf9_100%)] light:text-[#12203c]">
      <MarketingHeader />

      <main className="flex-1 px-6 py-14 md:py-20">
        <div className="mx-auto max-w-[760px]">
          <h1 className="text-[clamp(32px,4vw,48px)] leading-[1.1] font-semibold tracking-[-0.02em]">
            {title}
          </h1>
          <p className="mt-3 text-[13px] text-neutral-6 light:text-[#54627e]">
            Last updated {updated}
          </p>
          <div className="mt-10">{children}</div>
        </div>
      </main>

      <MarketingFooter active="sellers" />
    </div>
  );
}
