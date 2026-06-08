import Link from "next/link";
import Image from "next/image";
import { Plus, LayoutGrid } from "lucide-react";
import { headers } from "next/headers";
import axios from "axios";
import AuctionDashboard from "./AuctionDashboard";

async function fetchWithCookie(path: string) {
  try {
    const hdrs = await headers();
    const cookie = hdrs.get("cookie") ?? "";
    const res = await axios.get(
      `${process.env.NEXT_PUBLIC_API_URL}${path}`,
      { headers: { cookie } },
    );
    return res.data;
  } catch {
    return [];
  }
}


function EmptyState() {
  return (
    <>
      {/* seller-dashboard-empty__hero */}
      <div className="seller-dashboard-empty__hero text-center mb-10 md:mb-16">
        <h1 className="text-2xl md:text-[41px] font-semibold text-black leading-tight mb-3 md:mb-4">
          Sell your luxury watch quickly
        </h1>
        <p className="text-base md:text-[18px] text-neutral-3 mb-6 md:mb-8">
          Upload your watch, receive dealer bids, and get paid securely.
        </p>
        <Link
          href="/seller/listings/new"
          className="inline-flex items-center gap-2 bg-primary text-white text-base font-semibold px-6 md:px-8 py-3 md:py-3.5 hover:bg-primary/90 transition-colors"
        >
          <Plus className="w-5 h-5" />
          Add your first listing
        </Link>
      </div>

      {/* seller-dashboard-empty__how-it-works */}
      <div className="seller-dashboard-empty__how-it-works mb-10 md:mb-16">
        <div className="flex items-center gap-2 mb-6 md:mb-8 border-b border-neutral-8 pb-3">
          <LayoutGrid className="w-5 h-5 text-neutral-4" />
          <h2 className="text-sm font-semibold text-black">How it works</h2>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
          {[
            { step: "01", title: "List your watch", img: "/wrist-watch.svg" },
            { step: "02", title: "Receive bids", img: "/auction.svg" },
            { step: "03", title: "Get paid", img: "/money.svg" },
          ].map((card) => (
            <div
              key={card.step}
              className="bg-white border border-neutral-6 h-55 sm:h-64 flex flex-col items-center justify-between py-6 px-6 text-center"
            >
              <span className="text-xs font-semibold text-primary bg-primary/10 px-3 py-1">
                {card.step}
              </span>
              <Image
                src={card.img}
                alt={card.title}
                width={100}
                height={100}
                className="w-20 h-20 sm:w-25 sm:h-25 object-contain"
              />
              <h3 className="text-lg font-semibold text-black">{card.title}</h3>
            </div>
          ))}
        </div>
      </div>

      {/* seller-dashboard-empty__stats */}
      <div className="seller-dashboard-empty__stats bg-white border border-neutral-7 px-6 sm:px-12 py-6 sm:py-8 flex flex-col sm:flex-row items-center justify-center sm:divide-x sm:divide-neutral-8 gap-6 sm:gap-0">
        {[
          { value: "500", suffix: "+", label: "Verified Dealers" },
          { value: "15", suffix: " Minutes", label: "Average first bid" },
        ].map((stat, i) => (
          <div key={i} className="flex-1 text-center px-0 sm:px-8">
            <p className="text-[28px] sm:text-[33px] font-semibold text-black leading-tight">
              {stat.value}
              <span className="text-primary">{stat.suffix}</span>
            </p>
            <p className="text-sm text-neutral-4 mt-2">{stat.label}</p>
          </div>
        ))}
      </div>
    </>
  );
}

export default async function SellerDashboardPage() {
  const [auctions, transactions, pastAuctions] = await Promise.all([
    fetchWithCookie('/auctions/mine'),
    fetchWithCookie('/auctions/transactions'),
    fetchWithCookie('/auctions/mine/past'),
  ]);

  const hasListings =
    auctions.length > 0 ||
    transactions.length > 0 ||
    pastAuctions.length > 0;

  return hasListings ? (
    <AuctionDashboard
      auctions={auctions}
      transactions={transactions}
      pastAuctions={pastAuctions}
    />
  ) : (
    <EmptyState />
  );
}
