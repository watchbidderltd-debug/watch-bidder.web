"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Bell,
  CreditCard,
  Gavel,
  Inbox,
  Loader2,
  Settings,
  Tag,
} from "lucide-react";
import api from "@/lib/api";

interface Notification {
  id: string;
  type: string;
  message: string;
  metadata: Record<string, unknown> | null;
  read: boolean;
  createdAt: string;
}

const ICON_MAP: Record<string, { icon: React.ElementType; color: string }> = {
  promo_discount:     { icon: Tag,        color: "text-violet-600" },
  auction_frozen:     { icon: Gavel,      color: "text-warning" },
  bid_frozen:         { icon: Gavel,      color: "text-warning" },
  transaction_frozen: { icon: CreditCard, color: "text-warning" },
  system:             { icon: Settings,   color: "text-neutral-5" },
};

function getIcon(type: string) {
  return ICON_MAP[type] ?? { icon: Inbox, color: "text-neutral-5" };
}

const FILTERS = [
  { key: "all",                label: "All",          icon: Inbox },
  { key: "promo_discount",     label: "Promotions",   icon: Tag },
  { key: "auction_frozen",     label: "Auctions",     icon: Gavel },
  { key: "transaction_frozen", label: "Transactions", icon: CreditCard },
  { key: "system",             label: "System",       icon: Settings },
];

const TABS = ["All", "Unread", "Read"] as const;

function timeAgo(iso: string) {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

export default function DealerNotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);
  const [activeFilter, setActiveFilter] = useState("all");
  const [activeTab, setActiveTab] = useState<(typeof TABS)[number]>("All");

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Notification[]>("/notifications");
      setNotifications(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void fetchNotifications(); }, []);

  const markRead = async (id: string) => {
    await api.patch(`/notifications/${id}/read`);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await api.patch("/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  const unreadByFilter: Record<string, number> = { all: unreadCount };
  for (const n of notifications) {
    if (n.read) continue;
    const key = (n.type === "auction_frozen" || n.type === "bid_frozen")
      ? "auction_frozen"
      : n.type;
    unreadByFilter[key] = (unreadByFilter[key] ?? 0) + 1;
  }

  let filtered = notifications;
  if (activeFilter !== "all") {
    filtered = filtered.filter((n) =>
      activeFilter === "auction_frozen"
        ? n.type === "auction_frozen" || n.type === "bid_frozen"
        : n.type === activeFilter,
    );
  }
  if (activeTab === "Unread") filtered = filtered.filter((n) => !n.read);
  if (activeTab === "Read")   filtered = filtered.filter((n) => n.read);

  return (
    <div className="flex flex-col md:flex-row -mx-4 md:-mx-8 -mt-6 md:-mt-10">
      {/* Sidebar */}
      <aside className="w-full md:w-56 bg-white border-b md:border-b-0 md:border-r border-neutral-7 md:min-h-[calc(100vh-57px)] px-4 md:px-5 py-3 md:py-6">
        <p className="text-xs font-bold text-neutral-5 uppercase tracking-wider mb-3 hidden md:block">
          Filters
        </p>
        <div className="flex md:flex-col gap-2 md:gap-1 overflow-x-auto md:overflow-visible pb-1 md:pb-0">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              onClick={() => setActiveFilter(f.key)}
              className={`flex items-center gap-2 md:gap-3 px-3 py-2 md:py-2.5 rounded-lg text-sm font-semibold transition-colors whitespace-nowrap ${
                activeFilter === f.key
                  ? "bg-primary/10 text-primary"
                  : "text-neutral-4 hover:bg-neutral-9"
              }`}
            >
              <f.icon className="w-4 h-4 shrink-0" />
              <span>{f.label}</span>
              {(unreadByFilter[f.key] ?? 0) > 0 && (
                <span className={`ml-auto text-xs px-2 py-0.5 rounded-full ${
                  activeFilter === f.key
                    ? "bg-primary text-white"
                    : "bg-neutral-8 text-neutral-5"
                }`}>
                  {unreadByFilter[f.key]}
                </span>
              )}
            </button>
          ))}
        </div>
      </aside>

      {/* Main */}
      <main className="flex-1 px-4 md:px-8 py-6 md:py-8 max-w-[900px]">
        <div className="flex flex-col sm:flex-row sm:items-start justify-between mb-6 gap-3">
          <div>
            <h1 className="text-2xl font-bold text-black">Notifications</h1>
            <p className="text-sm text-neutral-4 mt-1">
              Promotions, auctions, and transaction alerts.
            </p>
          </div>
          {unreadCount > 0 && (
            <button
              onClick={markAllRead}
              disabled={markingAll}
              className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-9 disabled:opacity-50 transition-colors self-start shrink-0"
            >
              {markingAll
                ? <Loader2 className="w-4 h-4 animate-spin" />
                : <Bell className="w-4 h-4" />
              }
              Mark all read
            </button>
          )}
        </div>

        {/* Tabs */}
        <div className="flex gap-6 border-b border-neutral-7 mb-6">
          {TABS.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-3 text-sm font-semibold transition-colors whitespace-nowrap ${
                activeTab === tab
                  ? "text-primary border-b-2 border-primary"
                  : "text-neutral-5 hover:text-neutral-3"
              }`}
            >
              {tab}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="w-5 h-5 animate-spin text-neutral-5" />
          </div>
        ) : filtered.length === 0 ? (
          <div className="bg-white border border-neutral-8 rounded-xl px-8 py-16 flex flex-col items-center gap-3 text-center">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <Bell className="w-5 h-5 text-primary" />
            </div>
            <p className="text-sm font-semibold text-black">No notifications</p>
            <p className="text-xs text-neutral-5">
              Promotions and platform updates will appear here.
            </p>
          </div>
        ) : (
          <div className="flex flex-col gap-3">
            {filtered.map((n) => {
              const { icon: Icon, color } = getIcon(n.type);
              const isUnread = !n.read;
              const link = n.metadata?.link as string | undefined;
              const discountPct = n.type === "promo_discount"
                ? (n.metadata as { discountPercent?: number } | null)?.discountPercent
                : undefined;

              return (
                <div
                  key={n.id}
                  className={`bg-white rounded-xl px-4 md:px-5 py-3 md:py-4 flex items-start gap-3 md:gap-4 ${
                    isUnread
                      ? "border-l-4 border-l-primary border border-neutral-8"
                      : "border border-neutral-8 opacity-75"
                  }`}
                >
                  <div className={`w-9 h-9 rounded-full shrink-0 flex items-center justify-center ${
                    isUnread ? "bg-primary/10" : "bg-neutral-9"
                  }`}>
                    <Icon className={`w-4 h-4 ${color}`} />
                  </div>

                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 mb-1 flex-wrap">
                      {isUnread && (
                        <span className="text-[10px] font-bold text-white bg-primary px-2 py-0.5 rounded-full uppercase">
                          New
                        </span>
                      )}
                      <span className="text-xs text-neutral-5">{timeAgo(n.createdAt)}</span>
                    </div>

                    {discountPct !== undefined && (
                      <p className={`text-lg font-bold mb-1 ${isUnread ? "text-black" : "text-neutral-4"}`}>
                        {discountPct === 100 ? "Free listing" : `${discountPct}% off listing fee`}
                      </p>
                    )}

                    <p className={`text-sm leading-relaxed ${isUnread ? "text-neutral-3" : "text-neutral-5"}`}>
                      {n.message}
                    </p>

                    <div className="flex items-center gap-4 mt-2">
                      {link && (
                        <Link
                          href={link}
                          className="text-xs font-semibold text-primary hover:text-primary/80 transition-colors"
                        >
                          View
                        </Link>
                      )}
                      {isUnread && (
                        <button
                          onClick={() => void markRead(n.id)}
                          className="text-xs font-semibold text-neutral-4 hover:text-neutral-2 transition-colors"
                        >
                          Mark as read
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
