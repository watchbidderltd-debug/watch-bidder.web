"use client";

import { useEffect, useRef, useState } from "react";

const SOLD_ITEMS = [
  {
    id: "submariner-16610",
    image: "/marketing/sold-sub-16610.jpg",
    name: "Rolex Submariner",
    sub: "Ref. 16610 · Steel",
    price: "£12,500",
  },
  {
    id: "submariner-14060m",
    image: "/marketing/sold-sub-14060m.jpg",
    name: "Rolex Submariner",
    sub: "Ref. 14060M · No-date",
    price: "£9,000",
  },
  {
    id: "submariner-date",
    image: "/marketing/sold-sub-date.jpg",
    name: "Rolex Submariner",
    sub: "Submariner Date",
    price: "£8,500",
  },
];

export default function SoldRail() {
  const railRef = useRef<HTMLDivElement>(null);
  const [atStart, setAtStart] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [scrollable, setScrollable] = useState(false);

  function updateArrows() {
    const rail = railRef.current;
    if (!rail) return;
    const max = rail.scrollWidth - rail.clientWidth - 2;
    setScrollable(max > 0);
    setAtStart(rail.scrollLeft <= 2);
    setAtEnd(rail.scrollLeft >= max);
  }

  useEffect(() => {
    updateArrows();
    window.addEventListener("resize", updateArrows);
    return () => window.removeEventListener("resize", updateArrows);
  }, []);

  function scrollByStep(direction: 1 | -1) {
    const rail = railRef.current;
    if (!rail) return;
    const card = rail.querySelector<HTMLElement>("[data-sold-card]");
    const gap = 20;
    const step = card ? card.offsetWidth + gap : 420;
    rail.scrollBy({ left: direction * step, behavior: "smooth" });
  }

  return (
    <div>
      <div className="mb-7 flex items-end justify-between gap-6 md:mb-11">
        <div>
          <p className="mb-[18px] text-[11px] font-semibold uppercase tracking-[0.16em] text-primary light:text-primary-deep">
            Recently sold
          </p>
          <h2 className="text-[clamp(30px,3.8vw,48px)] leading-[1.14] font-semibold text-white light:text-[#12203c]">
            Sold on Luvore.
          </h2>
        </div>
        {scrollable && (
          <div className="flex gap-2.5">
            <button
              type="button"
              aria-label="Scroll left"
              disabled={atStart}
              onClick={() => scrollByStep(-1)}
              className="flex h-[46px] w-[46px] items-center justify-center rounded-full border border-white/[0.11] text-white transition-colors hover:border-primary hover:bg-primary/10 disabled:opacity-30 light:border-[#153c78]/[0.14] light:text-[#12203c]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M15 5l-7 7 7 7" />
              </svg>
            </button>
            <button
              type="button"
              aria-label="Scroll right"
              disabled={atEnd}
              onClick={() => scrollByStep(1)}
              className="flex h-[46px] w-[46px] items-center justify-center rounded-full border border-white/[0.11] text-white transition-colors hover:border-primary hover:bg-primary/10 disabled:opacity-30 light:border-[#153c78]/[0.14] light:text-[#12203c]"
            >
              <svg viewBox="0 0 24 24" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8">
                <path d="M9 5l7 7-7 7" />
              </svg>
            </button>
          </div>
        )}
      </div>
      <div
        ref={railRef}
        onScroll={updateArrows}
        className="flex snap-x snap-proximity gap-4 overflow-x-auto pb-1.5 [scrollbar-width:none] md:gap-[22px] [&::-webkit-scrollbar]:hidden"
      >
        {SOLD_ITEMS.map((item) => (
          <article
            key={item.id}
            data-sold-card
            className="flex min-h-[168px] flex-[0_0_clamp(330px,80vw,470px)] snap-start overflow-hidden rounded-[14px] border border-white/[0.06] bg-[color-mix(in_oklch,var(--color-black)_86%,white)] shadow-[0_18px_40px_-24px_rgba(0,0,0,0.55)] transition-all hover:-translate-y-1 hover:border-primary light:border-[#5E9FFF]/30 light:bg-white light:shadow-[0_14px_34px_-22px_rgba(41,132,255,0.38)]"
          >
            <div className="relative w-[clamp(150px,32vw,210px)] flex-none overflow-hidden">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt={item.name} loading="lazy" className="absolute inset-0 h-full w-full object-cover" />
              <span className="absolute left-3.5 top-3.5 inline-flex items-center gap-2 rounded-full bg-[linear-gradient(135deg,#8B5CF6_0%,#7C3AED_60%,#6D28D9_100%)] px-3.5 py-2 text-[11px] font-bold uppercase tracking-[0.14em] text-white shadow-[0_8px_20px_-6px_rgba(124,58,237,0.6)]">
                <i className="block h-[7px] w-[7px] rounded-full bg-white" />
                Sold
              </span>
            </div>
            <div className="flex flex-1 flex-col justify-center p-4 md:p-[22px]">
              <h3 className="mb-1 text-[17px] font-semibold text-white light:text-[#12203c]">{item.name}</h3>
              <p className="mb-4 text-[12.5px] text-neutral-6 light:text-[#545d69]">{item.sub}</p>
              <div className="flex items-baseline justify-between gap-3 border-t border-white/[0.06] pt-3 light:border-[#153c78]/[0.14]">
                <span className="text-[11px] uppercase tracking-[0.12em] text-neutral-6 light:text-[#545d69]">
                  Sold for
                </span>
                <span className="whitespace-nowrap text-[22px] font-semibold text-white light:text-[#12203c]">
                  {item.price}
                </span>
              </div>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
