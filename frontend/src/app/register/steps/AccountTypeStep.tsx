type AccountType = "seller" | "dealer" | "";

interface Option {
  key: "seller" | "dealer";
  label: string;
  desc: string;
}

const OPTIONS: Option[] = [
  {
    key: "seller",
    label: "Individual Seller",
    desc: "Sell your personal luxury watches through our trusted platform.",
  },
  {
    key: "dealer",
    label: "Professional Dealer",
    desc: "Bid on watches, manage inventory, and connect with sellers.",
  },
];

interface Props {
  accountType: AccountType;
  onSelect: (type: AccountType) => void;
  onNext: () => void;
}

export default function AccountTypeStep({ accountType, onSelect, onNext }: Props) {
  return (
    // account-type-step: radio-card selection for seller vs dealer
    <div className="account-type-step space-y-3">

      {/* account-type-step__options */}
      {OPTIONS.map((opt) => (
        // account-type-step__option--{seller|dealer}
        <button
          key={opt.key}
          onClick={() => onSelect(opt.key)}
          className={`account-type-step__option account-type-step__option--${opt.key} w-full rounded-xl border-2 p-5 text-left transition-all ${
            accountType === opt.key
              ? "border-primary bg-primary/5"
              : "border-neutral-7 bg-white hover:border-neutral-5"
          }`}
        >
          {/* account-type-step__option-header: radio dot + label */}
          <div className="account-type-step__option-header flex items-center gap-3 mb-1">
            <div
              className={`account-type-step__radio w-5 h-5 rounded-full border-2 flex items-center justify-center flex-shrink-0 ${
                accountType === opt.key ? "border-primary" : "border-neutral-6"
              }`}
            >
              {accountType === opt.key && (
                <div className="account-type-step__radio-dot w-2.5 h-2.5 rounded-full bg-primary" />
              )}
            </div>
            <span className="account-type-step__option-label text-base font-semibold text-black">
              {opt.label}
            </span>
          </div>
          <p className="account-type-step__option-desc ml-8 text-sm text-neutral-4">{opt.desc}</p>
        </button>
      ))}

      {/* account-type-step__continue-btn */}
      <button
        onClick={onNext}
        disabled={!accountType}
        className="account-type-step__continue-btn mt-4 w-full rounded-lg bg-primary py-3.5 text-base font-medium text-white hover:bg-primary/90 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
      >
        Continue
      </button>
    </div>
  );
}
