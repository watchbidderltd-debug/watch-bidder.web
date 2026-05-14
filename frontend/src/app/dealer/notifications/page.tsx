"use client";

import { useEffect, useState } from "react";
import { Bell, CheckCheck, Loader2 } from "lucide-react";
import api from "@/lib/api";

interface PromoDiscountMetadata {
  promoId: string;
  promoName: string;
  discountPercent: number;
}

interface DealerNotification {
  id: string;
  type: string;
  message: string;
  metadata: Record<string, unknown> | null;
  read: boolean;
  createdAt: string;
}

function formatDate(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

export default function DealerNotificationsPage() {
  const [notifications, setNotifications] = useState<DealerNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [markingAll, setMarkingAll] = useState(false);

  const fetchNotifications = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<DealerNotification[]>(
        "/dealer/notifications",
      );
      setNotifications(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchNotifications();
  }, []);

  const markRead = async (id: string) => {
    await api.patch(`/dealer/notifications/${id}/read`);
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n)),
    );
  };

  const markAllRead = async () => {
    setMarkingAll(true);
    try {
      await api.patch("/dealer/notifications/read-all");
      setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    } finally {
      setMarkingAll(false);
    }
  };

  const unreadCount = notifications.filter((n) => !n.read).length;

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-black">Notifications</h1>
          <p className="mt-1 text-sm text-neutral-4">
            Promotions and platform updates
          </p>
        </div>
        {unreadCount > 0 && (
          <button
            onClick={markAllRead}
            disabled={markingAll}
            className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-9 disabled:opacity-50 transition-colors shrink-0"
          >
            {markingAll ? (
              <Loader2 className="w-4 h-4 animate-spin" />
            ) : (
              <CheckCheck className="w-4 h-4" />
            )}
            Mark all read
          </button>
        )}
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-5 h-5 animate-spin text-neutral-5" />
        </div>
      ) : notifications.length === 0 ? (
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
        <div className="flex flex-col gap-2">
          {notifications.map((n) => (
            <div
              key={n.id}
              onClick={() => !n.read && void markRead(n.id)}
              className={`bg-white border rounded-xl px-5 py-4 transition-colors ${
                n.read
                  ? "border-neutral-8"
                  : "border-primary/30 cursor-pointer hover:border-primary/60"
              }`}
            >
              <div className="flex items-start gap-3">
                <div
                  className={`mt-1 w-2 h-2 rounded-full shrink-0 ${
                    n.read ? "bg-neutral-7" : "bg-primary"
                  }`}
                />
                <div className="flex-1 min-w-0">
                  {/* Type header */}
                  <div className="flex items-center gap-2 mb-2">
                    {n.type === 'promo_discount' && (
                      <span className="text-[11px] font-bold uppercase tracking-wider text-neutral-5">
                        Promotion
                      </span>
                    )}
                    <span className="text-[11px] text-neutral-5">
                      {formatDate(n.createdAt)}
                    </span>
                  </div>

                  {/* Promo discount value */}
                  {n.type === 'promo_discount' && n.metadata && (() => {
                    const m = n.metadata as unknown as PromoDiscountMetadata;
                    return (
                      <p className={`text-lg font-bold mb-1.5 ${n.read ? 'text-neutral-4' : 'text-black'}`}>
                        {m.discountPercent === 100 ? 'Free listing' : `${m.discountPercent}% off listing fee`}
                      </p>
                    );
                  })()}

                  {/* Message */}
                  <p className={`text-sm leading-relaxed ${n.read ? 'text-neutral-5' : 'text-neutral-3'}`}>
                    {n.message}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
