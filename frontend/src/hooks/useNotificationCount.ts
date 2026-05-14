"use client";

import { useEffect, useRef, useState } from "react";
import { io, type Socket } from "socket.io-client";
import { authClient } from "@/lib/auth-client";
import api from "@/lib/api";

export function useNotificationCount() {
  const [count, setCount] = useState(0);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchCount = () =>
      api
        .get<{ count: number }>("/dealer/notifications/unread-count")
        .then(({ data }) => { if (!cancelled) setCount(data.count); })
        .catch(() => {});

    // Fetch immediately on mount — don't wait for socket
    void fetchCount();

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

      // On every (re)connect — re-sync in case events were missed while disconnected
      socket.on("connect", () => void fetchCount());

      // Server pushes instant updates
      socket.on("notification.count", ({ count: c }: { count: number }) => {
        setCount(c);
      });
    };

    void connect();

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
    };
  }, []);

  return count;
}
