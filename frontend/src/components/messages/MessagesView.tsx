"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  MessageSquare,
  Search,
  Send,
  Tag,
  X,
} from "lucide-react";
import api from "@/lib/api";
import { useSession } from "@/lib/auth-client";
import { useSocket } from "@/context/SocketContext";
import {
  LISTING_REF_TYPE,
  listingRefDraft,
  listingRefFromMetadata,
  listingRefHref,
  parseListingRef,
  type ListingRef,
} from "@/lib/listing-ref";

type Message = {
  id: string;
  conversationId: string;
  senderId: string;
  receiverId: string;
  text: string;
  type: string;
  metadata: Record<string, unknown> | null;
  read: boolean;
  createdAt: string;
};

type Conversation = {
  id: string;
  otherUserId: string;
  otherUserName: string;
  updatedAt: string;
  lastMessage: Message | null;
  unreadCount: number;
};

// The listing an enquiry is about — shown in the composer before sending, and
// on the message itself afterwards, so both dealers can tell one thread's
// several deals apart. The link is dealer-only: listing pages live under
// /dealer, and a seller following one would just bounce off the layout guard,
// so sellers get the same label as plain text.
function ListingRefLine({
  listingRef,
  role,
  prefix = "",
}: {
  listingRef: ListingRef;
  role: "seller" | "dealer";
  prefix?: string;
}) {
  const label = `${prefix}${listingRef.label}`;

  if (role === "seller") {
    return (
      <p className="text-xs font-semibold text-neutral-4 truncate">{label}</p>
    );
  }

  return (
    <Link
      href={listingRefHref(listingRef)}
      className="block text-xs font-semibold text-primary hover:underline truncate"
    >
      {label} →
    </Link>
  );
}

function appendUniqueMessage(prev: Message[], next: Message) {
  if (prev.some((m) => m.id === next.id)) return prev;
  return [...prev, next];
}

function timeAgo(dateStr: string) {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

function formatTime(dateStr: string) {
  return new Date(dateStr).toLocaleTimeString("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
  });
}

function initials(name: string) {
  const parts = name.trim().split(" ").filter(Boolean);
  if (parts.length === 0) return "??";
  return parts
    .slice(0, 2)
    .map((p) => p[0])
    .join("")
    .toUpperCase();
}

export default function MessagesView({
  role,
  emptyText,
}: {
  role: "seller" | "dealer";
  emptyText: string;
}) {
  const { data: session } = useSession();
  const userId = session?.user?.id ?? "";
  const searchParams = useSearchParams();
  const router = useRouter();
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(
    null,
  );
  const [messages, setMessages] = useState<Message[]>([]);
  const [newMessage, setNewMessage] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [showChatMobile, setShowChatMobile] = useState(false);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState("");
  // The listing a dealer arrived from, if they came via a Message button.
  // Attached to the next message they send, then cleared.
  const [pendingRef, setPendingRef] = useState<ListingRef | null>(null);
  const { socket } = useSocket();
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const activeConversationIdRef = useRef<string | null>(null);
  // What we seeded the composer with, so a switch away can tell an untouched
  // draft (drop it) from one the dealer has since edited (keep it).
  const seededDraftRef = useRef<string | null>(null);

  useEffect(() => {
    activeConversationIdRef.current = activeConversationId;
  }, [activeConversationId]);

  // Seeded once, from the URL the Message button on a listing built. The ref
  // guard is what stops a later render — a socket event, a search keystroke —
  // from overwriting whatever the dealer has since typed.
  useEffect(() => {
    if (seededDraftRef.current !== null) return;
    const ref = parseListingRef(searchParams);
    if (!ref) return;
    const draft = listingRefDraft(ref);
    seededDraftRef.current = draft;
    setPendingRef(ref);
    setNewMessage(draft);
  }, [searchParams]);

  const filteredConversations = useMemo(() => {
    if (!searchTerm.trim()) return conversations;
    const s = searchTerm.trim().toLowerCase();
    return conversations.filter((c) => c.otherUserName.toLowerCase().includes(s));
  }, [conversations, searchTerm]);

  const activeConversation = useMemo(
    () => conversations.find((c) => c.id === activeConversationId) ?? null,
    [conversations, activeConversationId],
  );

  const loadConversations = async () => {
    const { data } = await api.get<Conversation[]>("/messages/conversations");
    setConversations(data);

    if (!activeConversationId && data.length > 0) {
      const fromQuery = searchParams.get("conv");
      const defaultId =
        fromQuery && data.some((c) => c.id === fromQuery) ? fromQuery : data[0].id;
      setActiveConversationId(defaultId);
    }
  };

  const loadMessages = async (conversationId: string) => {
    const { data } = await api.get<Message[]>(
      `/messages/conversations/${conversationId}/messages`,
    );
    setMessages(data);
    await api.patch(`/messages/conversations/${conversationId}/read`);
    setConversations((prev) =>
      prev.map((c) =>
        c.id === conversationId
          ? {
              ...c,
              unreadCount: 0,
            }
          : c,
      ),
    );
  };

  useEffect(() => {
    if (!userId) return;

    setLoading(true);
    loadConversations()
      .catch(() => {})
      .finally(() => setLoading(false));

    return () => {};
  }, [userId]);

  useEffect(() => {
    if (!activeConversationId) return;
    loadMessages(activeConversationId).catch(() => {});
  }, [activeConversationId]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    if (!userId || !socket) return;

    const onMessageCreated = (payload: { message?: Message }) => {
      const msg = payload?.message;
      if (!msg) return;

      setConversations((prev) => {
        const idx = prev.findIndex((c) => c.id === msg.conversationId);
        if (idx === -1) {
          loadConversations().catch(() => {});
          return prev;
        }

        const unreadIncrement =
          msg.receiverId === userId &&
          msg.conversationId !== activeConversationIdRef.current
            ? 1
            : 0;

        const next = [...prev];
        next[idx] = {
          ...next[idx],
          lastMessage: msg,
          updatedAt: msg.createdAt,
          unreadCount: next[idx].unreadCount + unreadIncrement,
        };

        next.sort((a, b) => {
          const at = a.lastMessage?.createdAt ?? a.updatedAt;
          const bt = b.lastMessage?.createdAt ?? b.updatedAt;
          return new Date(bt).getTime() - new Date(at).getTime();
        });

        return next;
      });

      if (msg.conversationId === activeConversationIdRef.current) {
        setMessages((prev) => appendUniqueMessage(prev, msg));
      }
    };

    const onConversationRead = (payload: { conversationId?: string; userId?: string }) => {
      if (!payload?.conversationId || payload.userId !== userId) return;
      setConversations((prev) =>
        prev.map((c) =>
          c.id === payload.conversationId ? { ...c, unreadCount: 0 } : c,
        ),
      );
    };

    socket.on("message.created", onMessageCreated);
    socket.on("conversation.read", onConversationRead);

    return () => {
      socket.off("message.created", onMessageCreated);
      socket.off("conversation.read", onConversationRead);
    };
  }, [userId, socket]);

  const handleSelectConversation = (conversationId: string) => {
    setActiveConversationId(conversationId);
    setShowChatMobile(true);
    // The listing reference belongs to the thread it was opened for. Moving to
    // another conversation drops it, or it would follow the dealer around and
    // get attached to an unrelated message — and the opening line we wrote
    // names that dealer's watch, so it goes too. Anything the dealer has since
    // typed is theirs and stays put.
    if (conversationId !== activeConversationId) {
      // Read into a local first: the updater below runs during a later render,
      // by which time the ref would already have been cleared.
      const seeded = seededDraftRef.current;
      seededDraftRef.current = null;
      setPendingRef(null);
      setNewMessage((draft) => (draft === seeded ? "" : draft));
    }
    const path = role === "seller" ? "/seller/messages" : "/dealer/messages";
    router.replace(`${path}?conv=${conversationId}`);
  };

  const handleSend = async () => {
    const text = newMessage.trim();
    if (!text || !activeConversationId || sending) return;

    setSending(true);
    setSendError("");
    try {
      // The reference rides on this one message, not on the conversation —
      // dealers keep a single thread across every deal they ever do, so the
      // item has to be pinned to what was actually said about it.
      const message = await api.post<Message>("/messages", {
        conversationId: activeConversationId,
        text,
        ...(pendingRef
          ? {
              type: LISTING_REF_TYPE,
              metadata: {
                kind: pendingRef.kind,
                id: pendingRef.id,
                label: pendingRef.label,
              },
            }
          : {}),
      });
      setMessages((prev) => appendUniqueMessage(prev, message.data));
      setNewMessage("");
      setPendingRef(null);
    } catch {
      setSendError("Failed to send message. Please try again.");
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-8 h-8 border-2 border-primary border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (conversations.length === 0) {
    return (
      <div className="flex-1 flex items-center justify-center px-6 min-h-[60vh]">
        <div className="text-center max-w-sm">
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
            <MessageSquare className="w-10 h-10 text-primary" />
          </div>
          <h2 className="text-xl font-semibold text-black mb-2">No messages yet</h2>
          <p className="text-sm text-neutral-4 leading-relaxed">{emptyText}</p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-1 min-h-[70vh] bg-white border border-neutral-7 rounded-xl overflow-hidden">
      <div
        className={`w-full md:w-[320px] border-r border-neutral-7 flex flex-col ${
          showChatMobile ? "hidden md:flex" : "flex"
        }`}
      >
        <div className="px-4 md:px-5 pt-5 pb-3">
          <h2 className="text-lg font-semibold text-black mb-4">Messages</h2>
          <div className="relative">
            <Search className="w-4 h-4 text-neutral-5 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search conversations..."
              className="w-full bg-neutral-9 border border-neutral-8 rounded-lg pl-9 pr-4 py-2.5 text-sm text-black placeholder-neutral-5 focus:outline-none focus:border-primary transition-colors"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto">
          {filteredConversations.map((c) => (
            <button
              key={c.id}
              onClick={() => handleSelectConversation(c.id)}
              className={`w-full flex items-start gap-3 px-4 md:px-5 py-4 text-left transition-colors ${
                activeConversationId === c.id
                  ? "bg-primary/5 border-l-4 border-l-primary"
                  : "hover:bg-neutral-9 border-l-4 border-l-transparent"
              }`}
            >
              <div className="w-10 h-10 rounded-full bg-neutral-8 flex items-center justify-center text-xs font-semibold text-neutral-3 shrink-0">
                {initials(c.otherUserName)}
              </div>
              <div className="flex-1 min-w-0">
                <div className="flex items-center justify-between mb-0.5">
                  <span
                    className={`text-sm ${
                      c.unreadCount > 0
                        ? "font-bold text-black"
                        : "font-semibold text-neutral-3"
                    }`}
                  >
                    {c.otherUserName}
                  </span>
                  <span className="text-[10px] text-neutral-5">
                    {timeAgo(c.lastMessage?.createdAt ?? c.updatedAt)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <p className="text-xs text-neutral-5 truncate flex-1">
                    {c.lastMessage?.text ?? "No messages yet"}
                  </p>
                  {c.unreadCount > 0 && (
                    <span className="text-[10px] min-w-5 h-5 px-1 rounded-full bg-primary text-white flex items-center justify-center font-semibold">
                      {c.unreadCount}
                    </span>
                  )}
                </div>
              </div>
            </button>
          ))}
        </div>
      </div>

      <div className={`flex-1 flex flex-col ${showChatMobile ? "flex" : "hidden md:flex"}`}>
        <div className="flex items-center gap-3 px-4 md:px-6 py-3 md:py-4 border-b border-neutral-7">
          <button
            className="md:hidden p-1 hover:bg-neutral-9 rounded-lg transition-colors"
            onClick={() => setShowChatMobile(false)}
          >
            <ArrowLeft className="w-5 h-5 text-black" />
          </button>
          <div className="w-9 h-9 rounded-full bg-neutral-8 flex items-center justify-center text-xs font-semibold text-neutral-3">
            {activeConversation ? initials(activeConversation.otherUserName) : "??"}
          </div>
          <p className="text-sm font-semibold text-black">
            {activeConversation?.otherUserName ?? "Select a conversation"}
          </p>
        </div>

        <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 md:py-6 flex flex-col gap-4 bg-neutral-9/40">
          {messages.map((msg) => {
            const isMe = msg.senderId === userId;
            const msgRef =
              msg.type === LISTING_REF_TYPE
                ? listingRefFromMetadata(msg.metadata)
                : null;
            return (
              <div key={msg.id} className={`flex ${isMe ? "justify-end" : "justify-start"}`}>
                <div
                  className={`max-w-[85%] sm:max-w-105 px-3 md:px-4 py-2.5 md:py-3 rounded-2xl ${
                    isMe
                      ? "bg-primary/10 text-black rounded-br-md"
                      : "bg-white border border-neutral-8 text-black rounded-bl-md"
                  }`}
                >
                  {msgRef && (
                    <ListingRefLine listingRef={msgRef} role={role} prefix="Re: " />
                  )}
                  <p className="text-sm leading-relaxed whitespace-pre-wrap">{msg.text}</p>
                  <p
                    className={`text-[10px] mt-1.5 ${
                      isMe ? "text-primary/60 text-right" : "text-neutral-5"
                    }`}
                  >
                    {formatTime(msg.createdAt)}
                  </p>
                </div>
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        <div className="px-3 md:px-6 py-3 md:py-4 border-t border-neutral-7 bg-white">
          {pendingRef && (
            <div className="flex items-center gap-2 mb-2 px-3 py-2 rounded-lg bg-primary/5 border border-primary/20">
              <Tag className="w-3.5 h-3.5 text-primary shrink-0" />
              <div className="min-w-0 flex-1">
                <p className="text-[10px] uppercase tracking-wide font-semibold text-neutral-5">
                  About this listing
                </p>
                <ListingRefLine listingRef={pendingRef} role={role} />
              </div>
              <button
                type="button"
                onClick={() => setPendingRef(null)}
                aria-label="Don't attach this listing"
                className="p-1 rounded-md hover:bg-primary/10 transition-colors shrink-0"
              >
                <X size={14} className="text-neutral-4" />
              </button>
            </div>
          )}
          {sendError && (
            <p className="text-xs text-error mb-2">{sendError}</p>
          )}
          <div className="flex items-center gap-2 md:gap-3">
            <input
              type="text"
              value={newMessage}
              onChange={(e) => setNewMessage(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  void handleSend();
                }
              }}
              placeholder="Type your reply..."
              className="flex-1 min-w-0 bg-neutral-9 border border-neutral-8 rounded-lg px-3 md:px-4 py-2.5 text-sm text-black placeholder-neutral-5 focus:outline-none focus:border-primary transition-colors"
            />
            <button
              onClick={() => {
                void handleSend();
              }}
              disabled={sending || !newMessage.trim()}
              className="w-10 h-10 bg-primary rounded-lg flex items-center justify-center hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4 text-white" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
