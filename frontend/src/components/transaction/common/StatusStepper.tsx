import { Check } from 'lucide-react';
import { phaseIndex } from '../utils';

export function StatusStepper({
  displayPhase,
  phases,
}: {
  displayPhase: string;
  phases: { key: string; label: string }[];
}) {
  const ci = phaseIndex(displayPhase, phases);
  const current = ci >= 0 ? ci : 0;

  return (
    <div className="bg-white border border-neutral-7 rounded-xl px-4 sm:px-6 py-4 sm:py-6">
      {/* Desktop */}
      <div className="hidden md:flex items-center">
        {phases.map((phase, i) => {
          const completed = i < current;
          const active = i === current;
          return (
            <div
              key={phase.key}
              className="flex items-center flex-1 last:flex-none"
            >
              <div className="flex flex-col items-center gap-1.5 min-w-20">
                <div
                  className={`w-8 h-8 rounded-full flex items-center justify-center transition-all ${
                    completed
                      ? 'bg-primary text-white'
                      : active
                        ? 'bg-primary text-white animate-pulse'
                        : 'border-2 border-neutral-6 text-neutral-5'
                  }`}
                >
                  {completed ? (
                    <Check size={16} />
                  ) : (
                    <span className="text-xs font-bold">{i + 1}</span>
                  )}
                </div>
                <span
                  className={`text-[11px] font-semibold text-center leading-tight ${completed || active ? 'text-black' : 'text-neutral-5'}`}
                >
                  {phase.label}
                </span>
              </div>
              {i < phases.length - 1 && (
                <div
                  className={`flex-1 h-0.5 mx-1 ${i < current ? 'bg-primary' : 'bg-neutral-7'}`}
                />
              )}
            </div>
          );
        })}
      </div>
      {/* Mobile */}
      <div className="md:hidden flex flex-col gap-0">
        {phases.map((phase, i) => {
          const completed = i < current;
          const active = i === current;
          return (
            <div key={phase.key} className="flex items-start gap-3">
              <div className="flex flex-col items-center">
                <div
                  className={`w-7 h-7 rounded-full flex items-center justify-center shrink-0 ${
                    completed
                      ? 'bg-primary text-white'
                      : active
                        ? 'bg-primary text-white animate-pulse'
                        : 'border-2 border-neutral-6 text-neutral-5'
                  }`}
                >
                  {completed ? (
                    <Check size={14} />
                  ) : (
                    <span className="text-[10px] font-bold">{i + 1}</span>
                  )}
                </div>
                {i < phases.length - 1 && (
                  <div
                    className={`w-0.5 h-6 my-1 ${i < current ? 'bg-primary' : 'bg-neutral-7'}`}
                  />
                )}
              </div>
              <p
                className={`text-sm font-semibold pt-1 ${completed || active ? 'text-black' : 'text-neutral-5'}`}
              >
                {phase.label}
              </p>
            </div>
          );
        })}
      </div>
    </div>
  );
}
