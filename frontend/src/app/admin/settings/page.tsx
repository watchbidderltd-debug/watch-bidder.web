"use client";

import { useEffect, useState } from "react";
import { Check, Loader2, Settings as SettingsIcon } from "lucide-react";
import api from "@/lib/api";

type SettingType = "number" | "percent" | "pence";

interface SettingDef {
  key: string;
  label: string;
  description: string;
  defaultValue: number;
  type: SettingType;
  unit: string;
  min: number;
  max: number;
  step: number;
}

interface RowState {
  display: string;
  serverValue: number;
  saving: boolean;
  savedAt: number | null;
  error: string | null;
}

function fromStorage(def: SettingDef, raw: string | undefined): number {
  if (raw === undefined || raw === "") return def.defaultValue;
  const n = Number(raw);
  if (Number.isNaN(n)) return def.defaultValue;
  return n;
}

// Storage value → display string. `percent` shows × 100; others as-is.
function toDisplay(def: SettingDef, stored: number): string {
  if (def.type === "percent") return String(stored * 100);
  return String(stored);
}

// Display string → storage value. Inverse of toDisplay.
function fromDisplay(def: SettingDef, display: string): number {
  const n = Number(display);
  if (def.type === "percent") return n / 100;
  return n;
}

function validate(def: SettingDef, display: string): string | null {
  if (display.trim() === "") return "Required";
  const n = Number(display);
  if (Number.isNaN(n)) return "Must be a number";
  const stored = fromDisplay(def, display);
  if (stored < def.min) return `Must be ≥ ${toDisplay(def, def.min)}`;
  if (stored > def.max) return `Must be ≤ ${toDisplay(def, def.max)}`;
  return null;
}

export default function AdminSettingsPage() {
  const [registry, setRegistry] = useState<SettingDef[]>([]);
  const [rows, setRows] = useState<Record<string, RowState>>({});
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  useEffect(() => {
    void load();
  }, []);

  async function load() {
    setLoading(true);
    setLoadError(null);
    try {
      const [schemaRes, valuesRes] = await Promise.all([
        api.get<SettingDef[]>("/admin/settings/schema"),
        api.get<Record<string, string>>("/admin/settings"),
      ]);
      const schema = schemaRes.data;
      const values = valuesRes.data;
      const next: Record<string, RowState> = {};
      for (const def of schema) {
        const stored = fromStorage(def, values[def.key]);
        next[def.key] = {
          display: toDisplay(def, stored),
          serverValue: stored,
          saving: false,
          savedAt: null,
          error: null,
        };
      }
      setRegistry(schema);
      setRows(next);
    } catch (err) {
      console.error(err);
      setLoadError("Failed to load settings");
    } finally {
      setLoading(false);
    }
  }

  function onChange(def: SettingDef, value: string) {
    setRows((prev) => ({
      ...prev,
      [def.key]: {
        ...prev[def.key],
        display: value,
        error: null,
        savedAt: null,
      },
    }));
  }

  async function save(def: SettingDef) {
    const row = rows[def.key];
    if (!row) return;
    const err = validate(def, row.display);
    if (err) {
      setRows((prev) => ({
        ...prev,
        [def.key]: { ...prev[def.key], error: err },
      }));
      return;
    }
    const stored = fromDisplay(def, row.display);
    setRows((prev) => ({
      ...prev,
      [def.key]: { ...prev[def.key], saving: true, error: null },
    }));
    try {
      await api.patch(`/admin/settings/${def.key}`, {
        value: String(stored),
      });
      setRows((prev) => ({
        ...prev,
        [def.key]: {
          ...prev[def.key],
          saving: false,
          serverValue: stored,
          savedAt: Date.now(),
        },
      }));
    } catch (e) {
      const message =
        (e as { response?: { data?: { message?: string } } })?.response?.data
          ?.message || "Save failed";
      setRows((prev) => ({
        ...prev,
        [def.key]: {
          ...prev[def.key],
          saving: false,
          error: message,
        },
      }));
    }
  }

  return (
    <div className="font-montserrat p-4 md:p-8 max-w-3xl mx-auto">
      <div className="flex items-center gap-2 mb-6">
        <SettingsIcon className="w-5 h-5 text-neutral-3" />
        <h1 className="text-xl font-bold text-black">Platform settings</h1>
      </div>

      {loading && (
        <div className="flex items-center gap-2 text-neutral-5 text-sm">
          <Loader2 className="w-4 h-4 animate-spin" /> Loading...
        </div>
      )}

      {loadError && (
        <div className="px-4 py-3 bg-red-50 border border-red-200 rounded-lg text-[13px] text-error">
          {loadError}
        </div>
      )}

      {!loading && !loadError && (
        <div className="flex flex-col gap-4">
          {registry.map((def) => {
            const row = rows[def.key];
            if (!row) return null;
            const dirty =
              fromDisplay(def, row.display) !== row.serverValue ||
              row.error !== null;
            return (
              <div
                key={def.key}
                className="bg-white border border-neutral-8 rounded-xl p-4 md:p-5"
              >
                <div className="flex flex-col gap-1 mb-3">
                  <label
                    htmlFor={def.key}
                    className="text-[14px] font-semibold text-black"
                  >
                    {def.label}
                  </label>
                  <p className="text-[12px] text-neutral-5 leading-5">
                    {def.description}
                  </p>
                  <p className="text-[11px] text-neutral-5">
                    Default: {toDisplay(def, def.defaultValue)} {def.unit}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <div className="relative flex-1">
                    <input
                      id={def.key}
                      type="number"
                      inputMode="decimal"
                      step={def.step}
                      value={row.display}
                      onChange={(e) => onChange(def, e.target.value)}
                      className="w-full bg-neutral-9 border border-neutral-8 rounded-lg pl-3 pr-14 py-2.5 text-sm text-black placeholder-neutral-5 focus:outline-none focus:border-primary"
                    />
                    <span className="absolute right-3 top-1/2 -translate-y-1/2 text-[12px] text-neutral-5 pointer-events-none">
                      {def.unit}
                    </span>
                  </div>
                  <button
                    onClick={() => void save(def)}
                    disabled={!dirty || row.saving}
                    className="px-4 py-2.5 rounded-lg text-xs font-semibold bg-primary text-white hover:bg-primary/90 disabled:bg-neutral-8 disabled:text-neutral-5 disabled:cursor-not-allowed transition-colors flex items-center gap-1.5 min-w-[80px] justify-center"
                  >
                    {row.saving ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : row.savedAt && !dirty ? (
                      <>
                        <Check className="w-3.5 h-3.5" /> Saved
                      </>
                    ) : (
                      "Save"
                    )}
                  </button>
                </div>

                {def.type === "pence" &&
                  !row.error &&
                  row.display.trim() !== "" &&
                  !Number.isNaN(Number(row.display)) && (
                    <p className="mt-2 text-[12px] text-neutral-5">
                      = £{(Number(row.display) / 100).toFixed(2)}
                    </p>
                  )}

                {row.error && (
                  <p className="mt-2 text-[12px] text-error">{row.error}</p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
