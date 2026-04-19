"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import { ArrowLeft, Watch } from "lucide-react";

interface Auction {
  id: string;
  brand: string;
  model: string;
  reference: string;
  serial: string;
  year: string;
  condition: string;
  hasBox: boolean;
  hasPapers: boolean;
  description: string;
  aiValuationMin: number;
  aiValuationMax: number;
  endsAt: string;
  createdAt: string;
  photos: string[];
  status: string;
  fulfilmentShip: boolean;
  fulfilmentMeetup: boolean;
  dealerRadiusMiles: number | null;
}

function formatTimeLeft(endsAt: string) {
  const diff = new Date(endsAt).getTime() - Date.now();
  if (diff <= 0) return { days: "00", hours: "00", mins: "00" };
  const d = Math.floor(diff / (1000 * 60 * 60 * 24));
  const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const m = Math.floor((diff / (1000 * 60)) % 60);
  return {
    days: String(d).padStart(2, "0"),
    hours: String(h).padStart(2, "0"),
    mins: String(m).padStart(2, "0"),
  };
}

function boxPapers(hasBox: boolean, hasPapers: boolean) {
  if (hasBox && hasPapers) return "Yes (Both)";
  if (hasBox) return "Box Only";
  if (hasPapers) return "Papers Only";
  return "None";
}

export default function AuctionDetail({ auction }: { auction: Auction }) {
  const [selectedPhoto, setSelectedPhoto] = useState(0);
  const [, tick] = useState(0);

  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const timeLeft = formatTimeLeft(auction.endsAt);
  const watchName = `${auction.brand} ${auction.model}`;
  const isEnded = auction.status === "ended";

  const details = [
    { label: "Brand", value: auction.brand },
    { label: "Model", value: auction.model },
    auction.reference && { label: "Ref. Number", value: auction.reference },
    auction.serial && { label: "Serial", value: auction.serial },
    auction.year && { label: "Year", value: auction.year },
    { label: "Condition", value: auction.condition },
    { label: "Box & Papers", value: boxPapers(auction.hasBox, auction.hasPapers) },
    {
      label: "Fulfilment",
      value: [auction.fulfilmentShip && "Ship", auction.fulfilmentMeetup && "Meetup"]
        .filter(Boolean)
        .join(", ") || "—",
    },
    {
      label: "Dealer Reach",
      value: auction.dealerRadiusMiles ? `Within ${auction.dealerRadiusMiles} miles` : "Nationwide",
    },
  ].filter(Boolean) as { label: string; value: string }[];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6 md:mb-8">
        <div className="flex items-center gap-3">
          <Link
            href="/seller/dashboard"
            className="p-1.5 rounded-lg hover:bg-neutral-8 transition-colors"
          >
            <ArrowLeft className="w-5 h-5 text-black" />
          </Link>
          <h1 className="text-xl md:text-2xl font-semibold text-black">
            {watchName}
          </h1>
        </div>
        {isEnded && (
          <span className="text-xs font-semibold text-neutral-5 border border-neutral-7 px-3 py-1.5 rounded-lg">
            Ended
          </span>
        )}
        {!isEnded && (
          <span className="flex items-center gap-1.5 text-xs font-semibold text-success">
            <span className="w-2 h-2 rounded-full bg-success" />
            LIVE
          </span>
        )}
      </div>

      {/* Three-col layout */}
      <div className="flex flex-col lg:flex-row gap-6 mb-8">
        {/* Photos */}
        <div className="w-full lg:flex-1">
          <div className="w-full aspect-square bg-neutral-8 rounded-xl overflow-hidden flex items-center justify-center mb-3">
            {auction.photos[selectedPhoto] ? (
              <img
                src={auction.photos[selectedPhoto]}
                alt={watchName}
                className="w-full h-full object-contain"
              />
            ) : (
              <Watch className="w-16 h-16 text-neutral-5" />
            )}
          </div>
          {auction.photos.length > 1 && (
            <div className="grid grid-cols-4 gap-2">
              {auction.photos.slice(0, 4).map((photo, i) => (
                <button
                  key={i}
                  onClick={() => setSelectedPhoto(i)}
                  className={`aspect-square bg-neutral-8 rounded-lg overflow-hidden border-2 transition-colors ${
                    i === selectedPhoto ? "border-primary" : "border-transparent"
                  }`}
                >
                  <img src={photo} alt="" className="w-full h-full object-contain" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Watch details */}
        <div className="w-full lg:flex-1">
          <h2 className="text-lg font-semibold text-black mb-5">Watch Details</h2>
          <div className="flex flex-col">
            {details.map((d, i) => (
              <div
                key={d.label}
                className={`flex justify-between py-3 ${
                  i !== details.length - 1 ? "border-b border-neutral-8" : ""
                }`}
              >
                <span className="text-sm text-neutral-5">{d.label}</span>
                <span className="text-sm font-semibold text-black">{d.value}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Auction info */}
        <div className="w-full lg:w-[320px] lg:shrink-0 bg-white border border-neutral-7 rounded-xl p-5 md:p-6">
          <h2 className="text-base font-semibold text-black mb-5">Auction Info</h2>

          {/* Countdown */}
          <div className="mb-5">
            <p className="text-xs text-neutral-5 uppercase tracking-wide mb-3">
              {isEnded ? "Ended" : "Time Left"}
            </p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { value: timeLeft.days, label: "Days" },
                { value: timeLeft.hours, label: "Hours" },
                { value: timeLeft.mins, label: "Mins" },
              ].map((t) => (
                <div key={t.label} className="bg-neutral-9 rounded-lg py-3 text-center">
                  <p className="text-xl font-bold text-black">{t.value}</p>
                  <p className="text-[10px] text-neutral-5 uppercase">{t.label}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Estimated value */}
          <div className="border-t border-neutral-8 pt-4 mb-4">
            <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-1">
              Estimated Value
            </p>
            <p className="text-lg font-bold text-black">
              £{auction.aiValuationMin.toLocaleString()} —{" "}
              £{auction.aiValuationMax.toLocaleString()}
            </p>
          </div>

          <div>
            <p className="text-[11px] text-neutral-5 uppercase tracking-wider mb-0.5">
              Total Bids
            </p>
            <p className="text-base font-bold text-black">0</p>
          </div>
        </div>
      </div>

      {/* Description */}
      {auction.description && (
        <div className="bg-white border border-neutral-7 rounded-xl p-4 md:p-6 mb-6">
          <h2 className="text-base font-semibold text-black mb-3">Seller Notes</h2>
          <p className="text-sm text-neutral-4 leading-relaxed">{auction.description}</p>
        </div>
      )}

      {/* Bids placeholder */}
      <div>
        <h2 className="text-lg font-semibold text-black mb-4">Bids</h2>
        <p className="text-sm text-neutral-4">No bids yet.</p>
      </div>
    </div>
  );
}
