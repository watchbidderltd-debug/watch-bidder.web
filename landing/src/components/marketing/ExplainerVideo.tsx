"use client";

import { useState } from "react";

// The still + play button stays until the visitor clicks, so the 15 MB film
// is never downloaded by people who don't watch it (preload is off too).
export default function ExplainerVideo() {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="relative aspect-video w-full overflow-hidden rounded-[22px] border border-white/[0.06] bg-[color-mix(in_oklch,var(--color-black)_86%,white)] shadow-[0_18px_50px_-24px_rgba(0,0,0,0.5)] light:border-[#5E9FFF]/30">
      {playing ? (
        <video
          src="/marketing/explainer.mp4"
          controls
          autoPlay
          playsInline
          preload="none"
          className="h-full w-full bg-black object-contain"
        />
      ) : (
        <>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/marketing/step2-watch.jpg"
            alt="A luxury watch on a wrist"
            loading="lazy"
            className="h-full w-full object-cover [filter:saturate(0.92)_contrast(1.02)]"
          />
          <div className="absolute inset-0 bg-[radial-gradient(560px_320px_at_50%_40%,color-mix(in_oklch,var(--color-black)_22%,transparent)_0%,color-mix(in_oklch,var(--color-black)_55%,transparent)_58%,color-mix(in_oklch,var(--color-black)_78%,transparent)_100%)]" />
          <button
            type="button"
            onClick={() => setPlaying(true)}
            aria-label="Play the explainer video"
            className="absolute left-1/2 top-1/2 flex h-16 w-16 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full bg-[linear-gradient(160deg,#5E9FFF_0%,#2984FF_55%,#1F6FDD_100%)] text-white shadow-[0_10px_30px_-6px_rgba(41,132,255,0.55)] transition-transform hover:scale-105 md:h-[84px] md:w-[84px]"
          >
            <svg viewBox="0 0 24 24" className="ml-[3px] h-[22px] w-[22px]" fill="currentColor" aria-hidden="true">
              <path d="M7 4.8v14.4c0 .9 1 1.5 1.8 1L20 13c.8-.5.8-1.6 0-2.1L8.8 3.8C8 3.3 7 3.9 7 4.8z" />
            </svg>
          </button>
          <span className="absolute bottom-3.5 right-3.5 rounded-full border border-white/[0.16] bg-black/[0.68] px-[11px] py-[5px] text-[10.5px] font-semibold tracking-[0.12em] text-neutral-9 backdrop-blur-[6px]">
            0:53
          </span>
        </>
      )}
    </div>
  );
}
