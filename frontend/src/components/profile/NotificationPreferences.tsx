"use client";

import { useEffect, useState } from "react";
import { Lock } from "lucide-react";
import api from "@/lib/api";
import type { NotificationCategory } from "@/lib/notifications";

type Channel = "in_app" | "email";
type Matrix = Record<NotificationCategory, Record<Channel, boolean>>;

const CATEGORIES: { key: NotificationCategory; label: string; desc: string }[] = [
  {
    key: "auctions",
    label: "Auctions",
    desc: "Bids, auction endings and closures",
  },
  {
    key: "transactions",
    label: "Transactions",
    desc: "Payments, shipping, verification and price changes",
  },
  {
    key: "messages",
    label: "Messages",
    desc: "Direct messages from other dealers and sellers",
  },
  {
    key: "promotions",
    label: "Promotions",
    desc: "Listing-fee offers and discounts",
  },
  {
    key: "system",
    label: "System",
    desc: "General account announcements",
  },
];

const cardStyle = {
  boxShadow: "0px 0px 3px rgba(182,182,182,0.30)",
  outline: "1px #EFF5F7 solid",
} as const;

export default function NotificationPreferences() {
  const [matrix, setMatrix] = useState<Matrix | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api
      .get<Matrix>("/notifications/preferences")
      .then((r) => setMatrix(r.data))
      .catch(() => setError("Couldn't load your preferences."));
  }, []);

  const toggle = async (category: NotificationCategory, channel: Channel) => {
    if (!matrix) return;
    const next = !matrix[category][channel];

    // Optimistic update — reflect immediately, revert if the save fails.
    setMatrix({
      ...matrix,
      [category]: { ...matrix[category], [channel]: next },
    });
    setError("");

    try {
      await api.patch("/notifications/preferences", {
        category,
        channel,
        enabled: next,
      });
    } catch {
      setMatrix((m) =>
        m
          ? { ...m, [category]: { ...m[category], [channel]: !next } }
          : m,
      );
      setError("Couldn't save that change. Please try again.");
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="bg-white p-6 sm:p-8 flex flex-col gap-6" style={cardStyle}>
        <div className="flex flex-col gap-2">
          <p className="text-2xl sm:text-[28px] font-semibold text-[#0F172A] leading-8">
            Notification preferences
          </p>
          <p className="text-sm sm:text-base text-[#0C0913]/50">
            Choose how you hear about each kind of update. In-app shows in your
            notifications; email sends to your inbox.
          </p>
        </div>

        {error && (
          <p className="rounded-lg border border-error/20 bg-error/5 px-4 py-3 text-sm text-error">
            {error}
          </p>
        )}

        {/* Column headers */}
        <div className="flex items-center border-b border-[#E2E8F0] pb-3">
          <span className="flex-1" />
          <span className="w-16 text-center text-[12px] font-semibold text-[#64748B]">
            In-app
          </span>
          <span className="w-16 text-center text-[12px] font-semibold text-[#64748B]">
            Email
          </span>
        </div>

        {/* Rows */}
        {CATEGORIES.map(({ key, label, desc }) => (
          <div key={key} className="flex items-center">
            <div className="flex-1 pr-4">
              <p className="text-[15px] font-semibold text-[#0F172A]">{label}</p>
              <p className="text-[13px] text-[#0C0913]/50">{desc}</p>
            </div>
            <div className="w-16 flex justify-center">
              <Toggle
                on={matrix?.[key]?.in_app ?? true}
                loading={!matrix}
                onClick={() => toggle(key, "in_app")}
              />
            </div>
            <div className="w-16 flex justify-center">
              <Toggle
                on={matrix?.[key]?.email ?? true}
                loading={!matrix}
                onClick={() => toggle(key, "email")}
              />
            </div>
          </div>
        ))}
      </div>

      {/* Always-on critical messages */}
      <div
        className="bg-white p-6 sm:p-8 flex items-start gap-3"
        style={cardStyle}
      >
        <Lock className="w-4 h-4 mt-0.5 text-neutral-5 flex-shrink-0" />
        <div className="flex flex-col gap-1">
          <p className="text-[15px] font-semibold text-[#0F172A]">
            Always delivered
          </p>
          <p className="text-[13px] text-[#0C0913]/50">
            Account-critical messages — suspension, dispute resolution, and
            dealer approval or rejection — are always sent and can&apos;t be
            turned off.
          </p>
        </div>
      </div>
    </div>
  );
}

function Toggle({
  on,
  loading,
  onClick,
}: {
  on: boolean;
  loading: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      disabled={loading}
      onClick={onClick}
      aria-pressed={on}
      className={`relative w-9 h-5 rounded-full transition-colors ${
        on ? "bg-primary" : "bg-neutral-7"
      } ${loading ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
    >
      <span
        className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
          on ? "translate-x-4" : "translate-x-0"
        }`}
      />
    </button>
  );
}
