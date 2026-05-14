"use client";

import { useEffect, useState } from "react";
import { Plus, Pencil, Trash2, X, Loader2, Tag } from "lucide-react";
import api from "@/lib/api";

type PromoStatus = "upcoming" | "live" | "ended";

interface Promo {
  id: string;
  name: string;
  discountPercent: number;
  windowStart: string;
  windowEnd: string;
  notificationMessage: string;
  emailEnabled: boolean;
  notificationSentAt: string | null;
  status: PromoStatus;
}

interface PromoFormData {
  name: string;
  discountPercent: number;
  windowStart: string;
  windowEnd: string;
  notificationMessage: string;
  emailEnabled: boolean;
}

const EMPTY_FORM: PromoFormData = {
  name: "",
  discountPercent: 20,
  windowStart: "",
  windowEnd: "",
  notificationMessage: "",
  emailEnabled: false,
};

const TABS: { label: string; value: PromoStatus | "all" }[] = [
  { label: "All", value: "all" },
  { label: "Upcoming", value: "upcoming" },
  { label: "Live", value: "live" },
  { label: "Ended", value: "ended" },
];

function statusBadge(status: PromoStatus) {
  const map: Record<PromoStatus, string> = {
    upcoming: "bg-blue-50 text-blue-600",
    live: "bg-primary/10 text-primary",
    ended: "bg-neutral-8 text-neutral-5",
  };
  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold ${map[status]}`}
    >
      {status === "live" && (
        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
      )}
      {status.charAt(0).toUpperCase() + status.slice(1)}
    </span>
  );
}

function formatDt(iso: string) {
  return new Date(iso).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function toLocalDatetimeValue(iso: string) {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function nowDatetimeValue() {
  return toLocalDatetimeValue(new Date().toISOString());
}

export default function AdminPromotionsPage() {
  const [promos, setPromos] = useState<Promo[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<PromoStatus | "all">("all");
  const [modalOpen, setModalOpen] = useState(false);
  const [editingPromo, setEditingPromo] = useState<Promo | null>(null);
  const [form, setForm] = useState<PromoFormData>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);
  const [error, setError] = useState("");

  const fetchPromos = async () => {
    setLoading(true);
    try {
      const { data } = await api.get<Promo[]>("/admin/promotions");
      setPromos(data);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void fetchPromos();
  }, []);

  const counts = promos.reduce(
    (acc, p) => {
      acc.all++;
      acc[p.status] = (acc[p.status] ?? 0) + 1;
      return acc;
    },
    { all: 0, upcoming: 0, live: 0, ended: 0 } as Record<string, number>,
  );

  const filtered =
    activeTab === "all" ? promos : promos.filter((p) => p.status === activeTab);

  const openCreate = () => {
    setEditingPromo(null);
    setForm(EMPTY_FORM);
    setError("");
    setModalOpen(true);
  };

  const openEdit = (promo: Promo) => {
    setEditingPromo(promo);
    setForm({
      name: promo.name,
      discountPercent: promo.discountPercent,
      windowStart: toLocalDatetimeValue(promo.windowStart),
      windowEnd: toLocalDatetimeValue(promo.windowEnd),
      notificationMessage: promo.notificationMessage,
      emailEnabled: promo.emailEnabled,
    });
    setError("");
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!form.name.trim()) return setError("Name is required");
    if (!form.windowStart) return setError("Start time is required");
    if (!form.windowEnd) return setError("End time is required");
    if (new Date(form.windowEnd) <= new Date(form.windowStart))
      return setError("End must be after start");
    if (!form.notificationMessage.trim())
      return setError("Notification message is required");

    setSaving(true);
    setError("");
    try {
      const payload = isLiveEditOnly
        ? { windowEnd: new Date(form.windowEnd).toISOString() }
        : {
            name: form.name,
            discountPercent: form.discountPercent,
            windowStart: new Date(form.windowStart).toISOString(),
            windowEnd: new Date(form.windowEnd).toISOString(),
            notificationMessage: form.notificationMessage,
            emailEnabled: form.emailEnabled,
          };

      if (editingPromo) {
        await api.patch(`/admin/promotions/${editingPromo.id}`, payload);
      } else {
        await api.post("/admin/promotions", payload);
      }

      setModalOpen(false);
      await fetchPromos();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      setError(msg ?? "Something went wrong");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await api.delete(`/admin/promotions/${id}`);
      setDeleteConfirmId(null);
      await fetchPromos();
    } catch (err: unknown) {
      const msg = (err as { response?: { data?: { message?: string } } })
        ?.response?.data?.message;
      alert(msg ?? "Delete failed");
    }
  };

  const isLiveEditOnly = editingPromo?.status === "live";

  return (
    <>
      <div className="mb-6 flex items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-black">
            Listing Fee Promotions
          </h1>
          <p className="mt-1 text-sm text-neutral-4">
            Time-windowed discounts on dealer-to-dealer listing fees
          </p>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-black bg-primary rounded-lg hover:bg-primary/90 transition-colors shrink-0"
        >
          <Plus className="w-4 h-4" />
          New promotion
        </button>
      </div>

      {/* Tabs */}
      <div className="flex overflow-x-auto border-b border-neutral-8 mb-6">
        {TABS.map((tab) => {
          const isActive = activeTab === tab.value;
          const count = counts[tab.value] ?? 0;
          return (
            <button
              key={tab.value}
              onClick={() => setActiveTab(tab.value)}
              className={`relative px-5 py-3 text-sm transition-colors ${
                isActive
                  ? "text-primary font-semibold"
                  : "text-neutral-4 font-normal hover:text-neutral-2"
              }`}
            >
              <span className="flex items-center gap-2">
                {tab.label}
                <span
                  className={`text-[11px] px-1.5 py-0.5 rounded-full ${
                    isActive
                      ? "bg-primary/10 text-primary"
                      : "bg-neutral-8 text-neutral-5"
                  }`}
                >
                  {count}
                </span>
              </span>
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary" />
              )}
            </button>
          );
        })}
      </div>

      {/* Table */}
      {loading ? (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="w-5 h-5 animate-spin text-neutral-5" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white border border-neutral-8 rounded-xl px-8 py-16 flex flex-col items-center gap-3 text-center">
          <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
            <Tag className="w-5 h-5 text-primary" />
          </div>
          <p className="text-sm font-semibold text-black">No promotions here</p>
          <p className="text-xs text-neutral-5 max-w-xs">
            {activeTab === "all"
              ? "Create your first listing-fee promotion to offer dealers a discount."
              : `No ${activeTab} promotions.`}
          </p>
        </div>
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden md:block bg-white border border-neutral-8 rounded-xl overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-neutral-8">
                  {[
                    "Name",
                    "Discount",
                    "Window",
                    "Status",
                    "Notifications",
                    "",
                  ].map((h) => (
                    <th
                      key={h}
                      className="px-5 py-3 text-left text-[11px] font-semibold text-neutral-4 uppercase tracking-wider"
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((promo) => (
                  <tr
                    key={promo.id}
                    className="border-b border-neutral-8 last:border-b-0 hover:bg-neutral-9 transition-colors"
                  >
                    <td className="px-5 py-3.5">
                      <p className="text-[13px] font-semibold text-black">
                        {promo.name}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="text-[13px] font-bold text-black">
                        {promo.discountPercent === 100
                          ? "Free listing"
                          : `${promo.discountPercent}% off`}
                      </span>
                    </td>
                    <td className="px-5 py-3.5">
                      <p className="text-[13px] text-black">
                        {formatDt(promo.windowStart)}
                      </p>
                      <p className="text-[11px] text-neutral-5">
                        → {formatDt(promo.windowEnd)}
                      </p>
                    </td>
                    <td className="px-5 py-3.5">{statusBadge(promo.status)}</td>
                    <td className="px-5 py-3.5">
                      <div className="flex flex-col gap-0.5">
                        <span className="text-[11px] text-neutral-4">
                          In-app always
                        </span>
                        {promo.emailEnabled && (
                          <span className="text-[11px] text-neutral-4">
                            + Email
                          </span>
                        )}
                        {promo.notificationSentAt && (
                          <span className="text-[11px] text-primary">
                            Sent {formatDt(promo.notificationSentAt)}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-3.5">
                      <div className="flex items-center gap-2 justify-end">
                        {promo.status !== "ended" && (
                          <button
                            onClick={() => openEdit(promo)}
                            className="p-1.5 hover:bg-neutral-8 rounded transition-colors"
                            title="Edit"
                          >
                            <Pencil className="w-3.5 h-3.5 text-neutral-4" />
                          </button>
                        )}
                        {promo.status === "upcoming" && (
                          <button
                            onClick={() => setDeleteConfirmId(promo.id)}
                            className="p-1.5 hover:bg-red-50 rounded transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5 text-error" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="md:hidden flex flex-col gap-3">
            {filtered.map((promo) => (
              <div
                key={promo.id}
                className="bg-white border border-neutral-8 rounded-xl p-4"
              >
                <div className="flex items-start justify-between gap-3 mb-3">
                  <div>
                    <p className="text-[13px] font-semibold text-black">
                      {promo.name}
                    </p>
                    <p className="text-[13px] font-bold text-black mt-0.5">
                      {promo.discountPercent === 100
                        ? "Free listing"
                        : `${promo.discountPercent}% off`}
                    </p>
                  </div>
                  {statusBadge(promo.status)}
                </div>
                <div className="grid grid-cols-2 gap-2 text-sm mb-3">
                  <div>
                    <span className="text-neutral-5 text-xs">Starts</span>
                    <div className="text-[13px] text-black">
                      {formatDt(promo.windowStart)}
                    </div>
                  </div>
                  <div>
                    <span className="text-neutral-5 text-xs">Ends</span>
                    <div className="text-[13px] text-black">
                      {formatDt(promo.windowEnd)}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  {promo.status !== "ended" && (
                    <button
                      onClick={() => openEdit(promo)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-9 transition-colors"
                    >
                      <Pencil className="w-3 h-3" /> Edit
                    </button>
                  )}
                  {promo.status === "upcoming" && (
                    <button
                      onClick={() => setDeleteConfirmId(promo.id)}
                      className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-error border border-red-200 rounded-lg hover:bg-red-50 transition-colors"
                    >
                      <Trash2 className="w-3 h-3" /> Delete
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Create / Edit modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden">
            {/* Modal header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-neutral-8">
              <h2 className="text-base font-bold text-black">
                {editingPromo ? "Edit promotion" : "New promotion"}
              </h2>
              <button
                onClick={() => setModalOpen(false)}
                className="p-1 hover:bg-neutral-9 rounded transition-colors"
              >
                <X className="w-5 h-5 text-neutral-4" />
              </button>
            </div>

            {/* Modal body */}
            <div className="px-6 py-5 flex flex-col gap-4 max-h-[70vh] overflow-y-auto">
              {isLiveEditOnly && (
                <div className="px-4 py-3 bg-amber-50 border border-amber-200 rounded-lg text-[13px] text-amber-700">
                  Promotion is live — only the end time can be changed.
                </div>
              )}

              {error && (
                <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-[13px] text-error">
                  {error}
                </div>
              )}

              {/* Name */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-black">
                  Promo name{" "}
                  <span className="font-normal text-neutral-5">
                    (admin label)
                  </span>
                </label>
                <input
                  type="text"
                  value={form.name}
                  disabled={isLiveEditOnly}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="e.g. Summer launch discount"
                  className="px-3 py-2 text-sm border border-neutral-7 rounded-lg focus:outline-none focus:border-primary disabled:bg-neutral-9 disabled:text-neutral-5"
                />
              </div>

              {/* Discount */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-black">
                  Discount
                </label>
                <div className="flex items-center gap-3">
                  <div className="flex-1 flex items-center gap-3">
                    <input
                      type="range"
                      min={1}
                      max={100}
                      value={form.discountPercent}
                      disabled={isLiveEditOnly}
                      onChange={(e) =>
                        setForm({
                          ...form,
                          discountPercent: Number(e.target.value),
                        })
                      }
                      className="flex-1 accent-primary disabled:opacity-40"
                    />
                    <span className="text-sm font-bold text-black w-16 text-right">
                      {form.discountPercent === 100
                        ? "Free"
                        : `${form.discountPercent}%`}
                    </span>
                  </div>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={form.discountPercent}
                    disabled={isLiveEditOnly}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        discountPercent: Math.min(
                          100,
                          Math.max(1, Number(e.target.value)),
                        ),
                      })
                    }
                    className="w-16 px-2 py-2 text-sm text-center border border-neutral-7 rounded-lg focus:outline-none focus:border-primary disabled:bg-neutral-9 disabled:text-neutral-5"
                  />
                </div>
                {form.discountPercent === 100 && (
                  <p className="text-[12px] text-primary font-semibold">
                    Free listing — dealers pay £0
                  </p>
                )}
              </div>

              {/* Window */}
              <div className="grid grid-cols-2 gap-3">
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-semibold text-black">
                    Start
                  </label>
                  <input
                    type="datetime-local"
                    value={form.windowStart}
                    min={nowDatetimeValue()}
                    disabled={isLiveEditOnly}
                    onChange={(e) =>
                      setForm({ ...form, windowStart: e.target.value })
                    }
                    className="px-3 py-2 text-sm border border-neutral-7 rounded-lg focus:outline-none focus:border-primary disabled:bg-neutral-9 disabled:text-neutral-5"
                  />
                </div>
                <div className="flex flex-col gap-1.5">
                  <label className="text-[13px] font-semibold text-black">
                    End
                  </label>
                  <input
                    type="datetime-local"
                    value={form.windowEnd}
                    min={nowDatetimeValue()}
                    onChange={(e) =>
                      setForm({ ...form, windowEnd: e.target.value })
                    }
                    className="px-3 py-2 text-sm border border-neutral-7 rounded-lg focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              {/* Notification message */}
              <div className="flex flex-col gap-1.5">
                <label className="text-[13px] font-semibold text-black">
                  Notification message
                </label>
                <textarea
                  rows={3}
                  value={form.notificationMessage}
                  disabled={isLiveEditOnly}
                  onChange={(e) =>
                    setForm({ ...form, notificationMessage: e.target.value })
                  }
                  placeholder="What dealers will see when the promo activates…"
                  className="px-3 py-2 text-sm border border-neutral-7 rounded-lg focus:outline-none focus:border-primary resize-none disabled:bg-neutral-9 disabled:text-neutral-5"
                />
              </div>

              {/* Email toggle */}
              <label className="flex items-center gap-3 cursor-pointer select-none">
                <div
                  onClick={() =>
                    !isLiveEditOnly &&
                    setForm({ ...form, emailEnabled: !form.emailEnabled })
                  }
                  className={`relative w-9 h-5 rounded-full transition-colors ${
                    form.emailEnabled ? "bg-primary" : "bg-neutral-7"
                  } ${isLiveEditOnly ? "opacity-40 cursor-not-allowed" : "cursor-pointer"}`}
                >
                  <span
                    className={`absolute top-0.5 left-0.5 w-4 h-4 bg-white rounded-full shadow transition-transform ${
                      form.emailEnabled ? "translate-x-4" : "translate-x-0"
                    }`}
                  />
                </div>
                <div>
                  <p className="text-[13px] font-semibold text-black">
                    Send email notification
                  </p>
                  <p className="text-[12px] text-neutral-5">
                    In-app is always sent; email is optional
                  </p>
                </div>
              </label>
            </div>

            {/* Modal footer */}
            <div className="flex items-center justify-end gap-3 px-6 py-4 border-t border-neutral-8">
              <button
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-9 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={handleSave}
                disabled={saving}
                className="flex items-center gap-2 px-4 py-2 text-sm font-semibold text-black bg-primary rounded-lg hover:bg-primary/90 disabled:opacity-50 transition-colors"
              >
                {saving && <Loader2 className="w-4 h-4 animate-spin" />}
                {editingPromo ? "Save changes" : "Create promotion"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Delete confirm */}
      {deleteConfirmId && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="w-full max-w-sm bg-white rounded-2xl shadow-xl p-6">
            <h3 className="text-base font-bold text-black mb-2">
              Delete promotion?
            </h3>
            <p className="text-sm text-neutral-4 mb-6">
              This will permanently delete the upcoming promotion. Active dealers
              will not be notified.
            </p>
            <div className="flex gap-3 justify-end">
              <button
                onClick={() => setDeleteConfirmId(null)}
                className="px-4 py-2 text-sm font-semibold text-neutral-3 border border-neutral-7 rounded-lg hover:bg-neutral-9 transition-colors"
              >
                Cancel
              </button>
              <button
                onClick={() => void handleDelete(deleteConfirmId)}
                className="px-4 py-2 text-sm font-semibold text-white bg-error rounded-lg hover:bg-error/90 transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
