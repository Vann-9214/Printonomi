import { Minus, Plus } from "@phosphor-icons/react";
import { formatPhp } from "../lib/pageRange";

interface PrintSettingsPanelProps {
  totalPages: number;
  selectedCount: number;
  rangeMode: "all" | "custom";
  customRangeInput: string;
  rangeError: string | null;
  copies: number;
  perCopyTotal: number;
  onRangeModeChange: (mode: "all" | "custom") => void;
  onCustomRangeChange: (value: string) => void;
  onCopiesChange: (copies: number) => void;
}

export function PrintSettingsPanel({
  totalPages,
  selectedCount,
  rangeMode,
  customRangeInput,
  rangeError,
  copies,
  perCopyTotal,
  onRangeModeChange,
  onCustomRangeChange,
  onCopiesChange,
}: PrintSettingsPanelProps) {
  const totalSheets = selectedCount * copies;

  return (
    <div className="space-y-3.5">
      {/* Pages to Print Card (PC-02 Frame 367 & MOB-02 Frame 454) */}
      <div
        className="rounded-[14px] border p-3.5 sm:p-4"
        style={{
          backgroundColor: "var(--palette-slate-50)",
          borderColor: "var(--border-strong)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <label
            htmlFor="pages-range-input"
            className="text-[13px] font-bold"
            style={{ color: "var(--text-primary)" }}
          >
            Pages to Print
          </label>

          {/* Compact Inline Segmented Switch: All (1-N) | Custom Pages */}
          <div
            className="inline-flex h-[28px] items-center gap-0.5 rounded-[8px] p-0.5"
            style={{ backgroundColor: "var(--border-subtle)" }}
          >
            <button
              type="button"
              onClick={() => onRangeModeChange("all")}
              className="tab-pill-transition focus-ring rounded-[6px] px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
              style={{
                backgroundColor: rangeMode === "all" ? "var(--bg-surface)" : "transparent",
                color: rangeMode === "all" ? "var(--action-primary)" : "var(--text-secondary)",
                boxShadow: rangeMode === "all" ? "var(--shadow-pill)" : "none",
              }}
            >
              All (1–{totalPages})
            </button>
            <button
              type="button"
              onClick={() => onRangeModeChange("custom")}
              className="tab-pill-transition focus-ring rounded-[6px] px-2.5 py-0.5 text-[11px] font-semibold whitespace-nowrap"
              style={{
                backgroundColor: rangeMode === "custom" ? "var(--bg-surface)" : "transparent",
                color: rangeMode === "custom" ? "var(--action-primary)" : "var(--text-secondary)",
                boxShadow: rangeMode === "custom" ? "var(--shadow-pill)" : "none",
              }}
            >
              Custom Pages
            </button>
          </div>
        </div>

        {/* Dedicated Page Range Input (Always visible & crisp when Custom, quick-activates Custom if edited) */}
        <div className="relative mt-2.5">
          <input
            id="pages-range-input"
            type="text"
            value={rangeMode === "all" ? `1-${totalPages}` : customRangeInput}
            onFocus={() => {
              if (rangeMode === "all") onRangeModeChange("custom");
            }}
            onChange={(e) => {
              if (rangeMode === "all") onRangeModeChange("custom");
              onCustomRangeChange(e.target.value);
            }}
            placeholder={`e.g. "4" or "1-${Math.min(3, totalPages)}, ${totalPages}"`}
            className="font-mono-tabular focus-ring h-11 w-full rounded-[10px] border pr-28 pl-3.5 text-sm font-semibold outline-none sm:h-11"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: rangeError
                ? "var(--status-error-dot)"
                : rangeMode === "custom"
                  ? "var(--action-primary)"
                  : "var(--border-strong)",
              color: "var(--text-primary)",
            }}
          />
          <span
            className="font-mono-tabular pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-[11px] font-bold"
            style={{
              color: rangeError ? "var(--status-error-text)" : "var(--action-primary)",
            }}
          >
            {selectedCount} unique pg{selectedCount === 1 ? "" : "s"}
          </span>
        </div>

        {rangeError ? (
          <p
            role="alert"
            className="mt-1.5 text-xs font-semibold"
            style={{ color: "var(--status-error-text)" }}
          >
            {rangeError}
          </p>
        ) : (
          <p className="mt-2 text-[11px] leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Type specific pages — e.g. &ldquo;4&rdquo; (only page 4) or &ldquo;1-3, {totalPages}
            &rdquo;. Unselected pages gray out automatically.
          </p>
        )}
      </div>

      {/* Copies Stepper Card (PC-02 Frame 373 & MOB-02 Frame 457) */}
      <div
        className="flex items-center justify-between gap-3 rounded-[14px] border px-3.5 py-3 sm:px-4"
        style={{
          backgroundColor: "var(--palette-slate-50)",
          borderColor: "var(--border-strong)",
        }}
      >
        <div className="min-w-0">
          <div className="text-[13px] font-bold" style={{ color: "var(--text-primary)" }}>
            Copies (Duplicate Sets)
          </div>
          <div
            className="font-mono-tabular mt-0.5 text-[11px]"
            style={{ color: "var(--text-secondary)" }}
          >
            <span className="sm:hidden">
              {copies} set{copies === 1 ? "" : "s"} × {formatPhp(perCopyTotal)} = {totalSheets}{" "}
              sheets
            </span>
            <span className="hidden sm:inline">
              Prints {copies} full set{copies === 1 ? "" : "s"} = {totalSheets} sheets total
            </span>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2.5">
          <button
            type="button"
            aria-label="Decrease copies"
            disabled={copies <= 1}
            onClick={() => onCopiesChange(Math.max(1, copies - 1))}
            className="tactile-press focus-ring flex h-11 w-11 items-center justify-center rounded-[10px] border disabled:opacity-40 sm:h-[38px] sm:w-[38px]"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
              color: "var(--text-primary)",
            }}
          >
            <Minus size={16} weight="bold" aria-hidden="true" />
          </button>
          <span
            className="font-mono-tabular w-7 text-center text-lg font-bold"
            style={{ color: "var(--text-primary)" }}
          >
            {copies}
          </span>
          <button
            type="button"
            aria-label="Increase copies"
            disabled={copies >= 99}
            onClick={() => onCopiesChange(Math.min(99, copies + 1))}
            className="tactile-press focus-ring flex h-11 w-11 items-center justify-center rounded-[10px] border disabled:opacity-40 sm:h-[38px] sm:w-[38px]"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
              color: "var(--text-primary)",
            }}
          >
            <Plus size={16} weight="bold" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
