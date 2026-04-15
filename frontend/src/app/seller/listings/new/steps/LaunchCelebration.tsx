"use client";

import { useEffect, useState } from "react";
import { Rocket } from "lucide-react";

interface Props {
  watchName: string;
  onDone: () => void;
}

export default function LaunchCelebration({ watchName, onDone }: Props) {
  const [phase, setPhase] = useState(0);

  useEffect(() => {
    const t1 = setTimeout(() => setPhase(1), 600);
    const t2 = setTimeout(() => setPhase(2), 1200);
    const t3 = setTimeout(onDone, 4000);
    return () => { clearTimeout(t1); clearTimeout(t2); clearTimeout(t3); };
  }, [onDone]);

  const CONFETTI_COLORS = ["bg-primary", "bg-success", "bg-accent-orange", "bg-error", "bg-yellow-400", "bg-purple-400"];

  return (
    // launch-celebration: full-screen overlay shown after auction launched
    <div className="launch-celebration fixed inset-0 z-50 bg-black/80 flex items-center justify-center font-montserrat">
      <div className="text-center px-6 max-w-md">

        {/* launch-celebration__icon */}
        <div className="launch-celebration__icon relative mb-8">
          <div className={`transition-all duration-700 ease-out ${phase >= 1 ? "scale-110" : "scale-100"}`}>

            {/* glow */}
            <div className={`absolute inset-0 mx-auto w-28 h-28 rounded-full transition-all duration-1000 ${phase >= 1 ? "bg-primary/30 scale-150 blur-xl" : "bg-transparent"}`} />

            {/* circle */}
            <div className={`relative mx-auto w-28 h-28 rounded-full flex items-center justify-center transition-all duration-700 ${phase >= 1 ? "bg-primary" : "bg-primary/80"}`}>
              <Rocket className={`w-12 h-12 text-white transition-all duration-700 ${phase >= 1 ? "-translate-y-1 -rotate-[15deg]" : ""}`} />
            </div>

            {/* confetti particles */}
            {phase >= 1 && [...Array(12)].map((_, i) => {
              const angle = (i / 12) * 360;
              const distance = 60 + (i * 3.3);
              const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
              return (
                <div
                  key={i}
                  className={`absolute ${color} rounded-sm`}
                  style={{
                    width: i % 2 === 0 ? 8 : 6,
                    height: i % 2 === 0 ? 8 : 12,
                    left: "50%",
                    top: "50%",
                    transform: `translate(-50%, -50%) rotate(${angle}deg) translateY(-${distance}px) rotate(${i * 30}deg)`,
                    opacity: phase >= 2 ? 0 : 1,
                    transition: `all ${0.8 + i * 0.03}s ease-out`,
                  }}
                />
              );
            })}
          </div>
        </div>

        {/* launch-celebration__text */}
        <div className={`launch-celebration__text transition-all duration-700 delay-300 ${phase >= 2 ? "opacity-100 translate-y-0" : "opacity-0 translate-y-4"}`}>
          <h1 className="text-3xl md:text-4xl font-bold text-white mb-3">Auction Launched!</h1>
          <p className="text-lg text-white/70 mb-2">{watchName || "Your watch"} is now live</p>
          <p className="text-sm text-white/50 mb-8">
            Verified dealers have been notified. Expect bids coming in shortly.
          </p>
          <div className="flex items-center justify-center gap-1.5">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="w-2 h-2 rounded-full bg-primary animate-pulse"
                style={{ animationDelay: `${i * 0.2}s` }}
              />
            ))}
          </div>
          <p className="text-xs text-white/40 mt-4">Redirecting to your dashboard...</p>
        </div>

      </div>
    </div>
  );
}
