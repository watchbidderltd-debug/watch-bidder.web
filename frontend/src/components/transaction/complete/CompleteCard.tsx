import { Check } from 'lucide-react';

export function CompleteCard() {
  return (
    <div className="bg-success/20 border border-success/30 rounded-xl p-6 flex items-center gap-4">
      <div className="w-12 h-12 bg-success rounded-full flex items-center justify-center shrink-0">
        <Check size={24} className="text-white" />
      </div>
      <div>
        <h3 className="text-lg font-bold text-black">Transaction Complete!</h3>
        <p className="text-sm text-neutral-4">
          Both parties have confirmed. This deal is finalised.
        </p>
      </div>
    </div>
  );
}
