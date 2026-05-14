"use client";

import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { io, type Socket } from "socket.io-client";
import { authClient } from "@/lib/auth-client";
import api from "@/lib/api";

interface SocketContextValue {
  socket: Socket | null;
  unreadMessages: number;
  unreadNotifications: number;
  setUnreadMessages: (n: number) => void;
}

const SocketContext = createContext<SocketContextValue>({
  socket: null,
  unreadMessages: 0,
  unreadNotifications: 0,
  setUnreadMessages: () => {},
});

export function useSocket() {
  return useContext(SocketContext);
}

interface SocketProviderProps {
  children: React.ReactNode;
  withNotifications?: boolean;
}

export function SocketProvider({ children, withNotifications = false }: SocketProviderProps) {
  const [socket, setSocket] = useState<Socket | null>(null);
  const [unreadMessages, setUnreadMessages] = useState(0);
  const [unreadNotifications, setUnreadNotifications] = useState(0);
  const socketRef = useRef<Socket | null>(null);

  useEffect(() => {
    let cancelled = false;

    const fetchCounts = async () => {
      const requests: Promise<unknown>[] = [
        api.get<{ unreadCount: number }>("/messages/unread-count").then(
          ({ data }) => { if (!cancelled) setUnreadMessages(data.unreadCount); },
        ).catch(() => {}),
      ];

      if (withNotifications) {
        requests.push(
          api.get<{ count: number }>("/dealer/notifications/unread-count").then(
            ({ data }) => { if (!cancelled) setUnreadNotifications(data.count); },
          ).catch(() => {}),
        );
      }

      await Promise.all(requests);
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

      const s = io(
        process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:4000",
        {
          path: "/messages/socket.io",
          withCredentials: true,
          transports: ["websocket", "polling"],
          auth: token ? { token } : undefined,
        },
      );

      socketRef.current = s;
      setSocket(s);

      s.on("connect", () => void fetchCounts());

      s.on("message.created", () => {
        api
          .get<{ unreadCount: number }>("/messages/unread-count")
          .then(({ data }) => { if (!cancelled) setUnreadMessages(data.unreadCount); })
          .catch(() => {});
      });

      s.on("conversation.read", () => {
        api
          .get<{ unreadCount: number }>("/messages/unread-count")
          .then(({ data }) => { if (!cancelled) setUnreadMessages(data.unreadCount); })
          .catch(() => {});
      });

      if (withNotifications) {
        s.on("notification.count", ({ count }: { count: number }) => {
          if (!cancelled) setUnreadNotifications(count);
        });
      }
    };

    void connect();

    return () => {
      cancelled = true;
      socketRef.current?.disconnect();
      socketRef.current = null;
      setSocket(null);
    };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <SocketContext.Provider
      value={{ socket, unreadMessages, unreadNotifications, setUnreadMessages }}
    >
      {children}
    </SocketContext.Provider>
  );
}
