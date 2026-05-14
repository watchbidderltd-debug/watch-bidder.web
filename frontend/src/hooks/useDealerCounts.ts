"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { authClient } from "@/lib/auth-client";
import api from "@/lib/api";

interface UnreadCounts {
  notifications: number;
  messages: number;
}

export function useUnreadCounts(withNotifications = false): UnreadCounts {
  const [counts, setCounts] = useState<UnreadCounts>({
    notifications: 0,
    messages: 0,
  });
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchCounts = async () => {
      const requests = [
        api.get<{ unreadCount: number }>("/messages/unread-count"),
        ...(withNotifications
          ? [api.get<{ count: number }>("/dealer/notifications/unread-count")]
          : []),
      ];
      const results = await Promise.allSettled(requests);
      if (cancelled) return;
      const [m, n] = results;
      setCounts({
        messages:
          m.status === "fulfilled"
            ? (m.value.data as { unreadCount: number }).unreadCount
            : 0,
        notifications:
          withNotifications && n?.status === "fulfilled"
            ? (n.value.data as { count: number }).count
            : 0,
      });
    };

    void fetchCounts();

    const connect = async () => {
      let token: string | undefined;
      try {
        const result = await authClient.getSession();
        token = result.data?.session?.token;
      } catch {
        return;
      }
      if (cancelled) return;

      const socket = io(
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
        {
          path: "/messages/socket.io",
          withCredentials: true,
          transports: ["websocket", "polling"],
          auth: token ? { token } : undefined,
        },
      );

      socketRef.current = socket;

      socket.on("connect", () => void fetchCounts());

      socket.on("message.created", () => {
        api
          .get<{ unreadCount: number }>("/messages/unread-count")
          .then(({ data }) =>
            setCounts((prev) => ({ ...prev, messages: data.unreadCount })),
          )
          .catch(() => {});
      });

      socket.on("conversation.read", () => {
        api
          .get<{ unreadCount: number }>("/messages/unread-count")
          .then(({ data }) =>
            setCounts((prev) => ({ ...prev, messages: data.unreadCount })),
          )
          .catch(() => {});
      });

      if (withNotifications) {
        socket.on("notification.count", ({ count }: { count: number }) => {
          setCounts((prev) => ({ ...prev, notifications: count }));
        });
      }
    };

    void connect();

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return counts;
}
