"use client";

import { useState } from "react";
import { ChevronIcon } from "@/components/icons";
import {
  applyCustomShortcut,
  stepDateRange,
  todayInColombo,
  type CustomShortcut,
  type DatePreset,
  type OrderScope,
} from "@/lib/insights.utils";

const PRESETS: { key: DatePreset; label: string }[] = [
  { key: "day", label: "Day" },
  { key: "week", label: "Week" },
  { key: "month", label: "Month" },
  { key: "year", label: "Year" },
  { key: "custom", label: "Custom" },
];

const SHORTCUTS: { key: CustomShortcut; label: string }[] = [
  { key: "last_7", label: "Last 7d" },
  { key: "last_14", label: "Last 14d" },
  { key: "last_30", label: "Last 30d" },
  { key: "this_month", label: "This month" },
  { key: "last_month", label: "Last month" },
];

const SCOPES: { key: OrderScope; label: string }[] = [
  { key: "all_active", label: "All active" },
  { key: "confirmed_plus", label: "Confirmed+" },
  { key: "delivered_only", label: "Delivered" },
];

export function InsightsDateFilter({
  preset,
  anchorDate,
  customStart,
  customEnd,
  scope,
  rangeLabel,
  prevLabel,
  loading,
  onChangeRange,
  onChangeScope,
}: {
  preset: DatePreset;
  anchorDate: string;
  customStart: string;
  customEnd: string;
  scope: OrderScope;
  rangeLabel: string;
  prevLabel: string;
  loading: boolean;
  onChangeRange: (next: {
    preset: DatePreset;
    anchorDate: string;
    customStart: string;
    customEnd: string;
  }) => void;
  onChangeScope: (scope: OrderScope) => void;
}) {
  const [showCustom, setShowCustom] = useState(preset === "custom");

  function pickPreset(next: DatePreset) {
    if (next === "custom") {
      setShowCustom(true);
      onChangeRange({ preset: "custom", anchorDate, customStart, customEnd });
    } else {
      setShowCustom(false);
      onChangeRange({ preset: next, anchorDate, customStart, customEnd });
    }
  }

  function step(dir: -1 | 1) {
    const stepped = stepDateRange(preset, anchorDate, dir, customStart, customEnd);
    onChangeRange({
      preset,
      anchorDate: stepped.anchorDate,
      customStart: stepped.customStart ?? customStart,
      customEnd: stepped.customEnd ?? customEnd,
    });
  }

  function resetCurrent() {
    const today = todayInColombo();
    if (preset === "custom") {
      const sc = applyCustomShortcut("last_30");
      onChangeRange({
        preset: "custom",
        anchorDate: today,
        customStart: sc.customStart,
        customEnd: sc.customEnd,
      });
    } else {
      onChangeRange({ preset, anchorDate: today, customStart, customEnd });
    }
  }

  function pickShortcut(sc: CustomShortcut) {
    const { customStart: s, customEnd: e } = applyCustomShortcut(sc);
    setShowCustom(true);
    onChangeRange({
      preset: "custom",
      anchorDate: e,
      customStart: s,
      customEnd: e,
    });
  }

  return (
    <div className="space-y-3 rounded-[1.25rem] border border-line bg-ivory p-3.5 sm:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <div className="no-scrollbar flex flex-1 gap-1 overflow-x-auto rounded-xl bg-mist p-1" role="group" aria-label="Date range preset">
          {PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              disabled={loading}
              aria-pressed={preset === p.key}
              onClick={() => pickPreset(p.key)}
              className={`min-h-10 flex-1 rounded-lg px-2.5 text-[0.85rem] font-medium whitespace-nowrap transition ${
                preset === p.key ? "bg-ivory text-ink shadow-sm" : "text-ink/65 hover:text-ink"
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            disabled={loading}
            onClick={() => step(-1)}
            aria-label="Previous period"
            className="grid size-10 place-items-center rounded-xl border border-line bg-mist/60 hover:bg-mist disabled:opacity-40"
          >
            <ChevronIcon className="size-4 rotate-180" />
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={resetCurrent}
            className="min-h-10 rounded-xl border border-line bg-mist/60 px-3 text-[0.82rem] font-medium hover:bg-mist disabled:opacity-40"
          >
            Current
          </button>
          <button
            type="button"
            disabled={loading}
            onClick={() => step(1)}
            aria-label="Next period"
            className="grid size-10 place-items-center rounded-xl border border-line bg-mist/60 hover:bg-mist disabled:opacity-40"
          >
            <ChevronIcon className="size-4" />
          </button>
        </div>
      </div>

      {showCustom && (
        <div className="space-y-2.5 border-t border-line pt-3">
          <div className="no-scrollbar flex gap-1.5 overflow-x-auto pb-0.5">
            {SHORTCUTS.map((s) => (
              <button
                key={s.key}
                type="button"
                disabled={loading}
                onClick={() => pickShortcut(s.key)}
                className="min-h-9 shrink-0 rounded-full border border-line bg-mist/70 px-3 text-[0.8rem] font-medium hover:bg-sage-soft"
              >
                {s.label}
              </button>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-2.5">
            <label className="block">
              <span className="mb-1 block text-[0.75rem] font-medium text-ink/65">From</span>
              <input
                type="date"
                value={customStart}
                onChange={(e) =>
                  onChangeRange({
                    preset: "custom",
                    anchorDate,
                    customStart: e.target.value,
                    customEnd,
                  })
                }
                className="field min-h-10 py-2 text-[0.88rem]"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-[0.75rem] font-medium text-ink/65">To</span>
              <input
                type="date"
                value={customEnd}
                onChange={(e) =>
                  onChangeRange({
                    preset: "custom",
                    anchorDate,
                    customStart,
                    customEnd: e.target.value,
                  })
                }
                className="field min-h-10 py-2 text-[0.88rem]"
              />
            </label>
          </div>
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2.5 border-t border-line pt-3">
        <div className="min-w-0">
          <p className="text-[0.88rem] font-semibold text-ink">{rangeLabel}</p>
          <p className="text-[0.78rem] text-ink/55">vs. {prevLabel}</p>
        </div>
        <div className="flex items-center gap-1 rounded-xl bg-mist p-1" role="group" aria-label="Order status scope">
          {SCOPES.map((s) => (
            <button
              key={s.key}
              type="button"
              disabled={loading}
              aria-pressed={scope === s.key}
              onClick={() => onChangeScope(s.key)}
              className={`min-h-9 rounded-lg px-2.5 text-[0.8rem] font-medium whitespace-nowrap transition ${
                scope === s.key ? "bg-ink text-ivory shadow-sm" : "text-ink/65 hover:text-ink"
              }`}
            >
              {s.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
