"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  MessageSquare,
  Search,
} from "lucide-react";
import api from "@/lib/api";

type ConversationRow = {
  id: string;
  sellerId: string;
  sellerName: string;
  dealerId: string;
  dealerName: string;
  lastMessage: string | null;
  lastActivityAt: string;
  messageCount: number;
};

type PaginatedConversations = {
  items: ConversationRow[];
  total: number;
  page: number;
  limit: number;
};

type ThreadMessage = {
  id: string;
  text: string;
  createdAt: string;
  senderId: string;
  senderName: string;
  senderRole: string | null;
};

type ConversationThread = {
  conversationId: string;
  sellerId: string;
  sellerName: string;
  dealerId: string;
  dealerName: string;
  messages: ThreadMessage[];
};

const PAGE_SIZE = 20;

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
  return new Date(dateStr).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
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

export default function AdminMessagesPage() {
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PaginatedConversations | null>(null);
  const [loading, setLoading] = useState(true);

  const [activeId, setActiveId] = useState<string | null>(null);
  const [thread, setThread] = useState<ConversationThread | null>(null);
  const [threadLoading, setThreadLoading] = useState(false);
  const [showThreadMobile, setShowThreadMobile] = useState(false);

  const fetchConversations = useCallback(
    async (p: number, term: string) => {
      setLoading(true);
      try {
        const params = new URLSearchParams({
          page: String(p),
          limit: String(PAGE_SIZE),
        });
        if (term.trim()) params.set("search", term.trim());
        const { data: res } = await api.get<PaginatedConversations>(
          `/admin/conversations?${params.toString()}`,
        );
        setData(res);
      } catch {
        setData({ items: [], total: 0, page: p, limit: PAGE_SIZE });
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  // Debounce so typing in the search box doesn't fire a request per keystroke.
  useEffect(() => {
    const t = setTimeout(() => {
      void fetchConversations(page, search);
    }, 300);
    return () => clearTimeout(t);
  }, [fetchConversations, page, search]);

  useEffect(() => {
    if (!activeId) {
      setThread(null);
      return;
    }
    setThreadLoading(true);
    api
      .get<ConversationThread>(`/admin/conversations/${activeId}`)
      .then(({ data: res }) => setThread(res))
      .catch(() => setThread(null))
      .finally(() => setThreadLoading(false));
  }, [activeId]);

  const totalPages = data ? Math.ceil(data.total / PAGE_SIZE) : 1;

  const handleSelect = (id: string) => {
    setActiveId(id);
    setShowThreadMobile(true);
  };

  const headerCount = useMemo(() => {
    if (!data) return null;
    return `${data.total.toLocaleString()} conversation${data.total === 1 ? "" : "s"}`;
  }, [data]);

  return (
    <>
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-black">Messages</h1>
        <p className="mt-1 text-sm text-neutral-4">
          Read-only oversight of seller and dealer conversations.
          {headerCount ? ` ${headerCount}.` : ""}
        </p>
      </div>

      <div className="flex flex-1 min-h-[70vh] bg-white border border-neutral-7 rounded-xl overflow-hidden">
        {/* Conversation list */}
        <div
          className={`w-full md:w-[340px] border-r border-neutral-7 flex flex-col ${
            showThreadMobile ? "hidden md:flex" : "flex"
          }`}
        >
          <div className="px-4 md:px-5 pt-5 pb-3">
            <div className="relative">
              <Search className="w-4 h-4 text-neutral-5 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by participant name..."
                className="w-full bg-neutral-9 border border-neutral-8 rounded-lg pl-9 pr-4 py-2.5 text-sm text-black placeholder-neutral-5 focus:outline-none focus:border-primary transition-colors"
              />
            </div>
          </div>

          <div className="flex-1 overflow-y-auto">
            {loading && (
              <p className="text-sm text-neutral-5 text-center py-8">Loading…</p>
            )}
            {!loading && (!data || data.items.length === 0) && (
              <p className="text-sm text-neutral-5 text-center py-8">
                No conversations found.
              </p>
            )}
            {!loading &&
              data?.items.map((c) => (
                <button
                  key={c.id}
                  onClick={() => handleSelect(c.id)}
                  className={`w-full flex items-start gap-3 px-4 md:px-5 py-4 text-left transition-colors ${
                    activeId === c.id
                      ? "bg-primary/5 border-l-4 border-l-primary"
                      : "hover:bg-neutral-9 border-l-4 border-l-transparent"
                  }`}
                >
                  <div className="w-10 h-10 rounded-full bg-neutral-8 flex items-center justify-center text-xs font-semibold text-neutral-3 shrink-0">
                    {initials(`${c.sellerName} ${c.dealerName}`)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-0.5 gap-2">
                      <span className="text-sm font-semibold text-neutral-3 truncate">
                        {c.sellerName} &amp; {c.dealerName}
                      </span>
                      <span className="text-[10px] text-neutral-5 shrink-0">
                        {timeAgo(c.lastActivityAt)}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <p className="text-xs text-neutral-5 truncate flex-1">
                        {c.lastMessage ?? "No messages yet"}
                      </p>
                      <span className="text-[10px] text-neutral-5 shrink-0">
                        {c.messageCount} msg{c.messageCount === 1 ? "" : "s"}
                      </span>
                    </div>
                  </div>
                </button>
              ))}
          </div>

          {data && totalPages > 1 && (
            <div className="flex items-center justify-between px-4 py-3 border-t border-neutral-7">
              <span className="text-[12px] text-neutral-5">
                Page {page} / {totalPages}
              </span>
              <div className="flex items-center gap-1">
                <button
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                  className="p-1.5 hover:bg-neutral-9 rounded transition-colors disabled:opacity-40"
                >
                  <ChevronLeft size={16} className="text-neutral-4" />
                </button>
                <button
                  disabled={page >= totalPages}
                  onClick={() => setPage((p) => p + 1)}
                  className="p-1.5 hover:bg-neutral-9 rounded transition-colors disabled:opacity-40"
                >
                  <ChevronRight size={16} className="text-neutral-4" />
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Thread (read-only) */}
        <div
          className={`flex-1 flex flex-col ${
            showThreadMobile ? "flex" : "hidden md:flex"
          }`}
        >
          {!activeId ? (
            <div className="flex-1 flex items-center justify-center px-6">
              <div className="text-center max-w-sm">
                <div className="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-4">
                  <MessageSquare className="w-8 h-8 text-primary" />
                </div>
                <p className="text-sm text-neutral-4">
                  Select a conversation to view its full history.
                </p>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-3 px-4 md:px-6 py-3 md:py-4 border-b border-neutral-7">
                <button
                  className="md:hidden p-1 hover:bg-neutral-9 rounded-lg transition-colors"
                  onClick={() => setShowThreadMobile(false)}
                >
                  <ArrowLeft className="w-5 h-5 text-black" />
                </button>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-black truncate">
                    {thread
                      ? `${thread.sellerName} & ${thread.dealerName}`
                      : "Conversation"}
                  </p>
                  <p className="text-[11px] text-neutral-5">Read-only</p>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto px-4 md:px-6 py-4 md:py-6 flex flex-col gap-4 bg-neutral-9/40">
                {threadLoading ? (
                  <p className="text-sm text-neutral-5 text-center py-8">
                    Loading…
                  </p>
                ) : !thread || thread.messages.length === 0 ? (
                  <p className="text-sm text-neutral-5 text-center py-8">
                    No messages.
                  </p>
                ) : (
                  thread.messages.map((m) => {
                    // Align by which participant sent it, not by role — a
                    // conversation can be between two same-role users, and the
                    // global role would then stack both on one side.
                    const dealerSide = m.senderId === thread.dealerId;
                    return (
                      <div
                        key={m.id}
                        className={`flex ${
                          dealerSide ? "justify-end" : "justify-start"
                        }`}
                      >
                        <div
                          className={`max-w-[85%] sm:max-w-105 px-3 md:px-4 py-2.5 md:py-3 rounded-2xl ${
                            dealerSide
                              ? "bg-primary/10 text-black rounded-br-md"
                              : "bg-white border border-neutral-8 text-black rounded-bl-md"
                          }`}
                        >
                          <p className="text-[11px] font-semibold text-neutral-4 mb-1">
                            {m.senderName}
                            <span className="ml-1.5 font-normal text-neutral-5">
                              {dealerSide ? "Dealer" : "Seller"}
                            </span>
                          </p>
                          <p className="text-sm leading-relaxed whitespace-pre-wrap">
                            {m.text}
                          </p>
                          <p className="text-[10px] mt-1.5 text-neutral-5">
                            {formatTime(m.createdAt)}
                          </p>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </>
  );
}
