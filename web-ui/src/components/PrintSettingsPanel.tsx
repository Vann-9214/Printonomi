import { Coins, CreditCard, Minus, Palette, Plus, SelectionBackground } from "@phosphor-icons/react";
import type { PaymentMethod, SystemSettings } from "@shared/contracts/types";
import { formatPhp } from "../lib/pageRange";

interface PrintSettingsPanelProps {
  config: SystemSettings;
  totalPages: number;
  rangeMode: "all" | "custom";
  customRangeInput: string;
  rangeError: string | null;
  colorMode: "all_bw" | "all_color" | "custom";
  copies: number;
  paymentMethod: PaymentMethod;
  isOfflineCoinOnly: boolean;
  onRangeModeChange: (mode: "all" | "custom") => void;
  onCustomRangeChange: (value: string) => void;
  onColorModeChange: (mode: "all_bw" | "all_color" | "custom") => void;
  onCopiesChange: (copies: number) => void;
  onPaymentMethodChange: (method: PaymentMethod) => void;
}

export function PrintSettingsPanel({
  config,
  totalPages,
  rangeMode,
  customRangeInput,
  rangeError,
  colorMode,
  copies,
  paymentMethod,
  isOfflineCoinOnly,
  onRangeModeChange,
  onCustomRangeChange,
  onColorModeChange,
  onCopiesChange,
  onPaymentMethodChange,
}: PrintSettingsPanelProps) {
  return (
    <div className="space-y-4">
      {/* Pages to Print */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
          Pages to Print (A4 • 1–{totalPages})
        </label>
        <div
          className="grid grid-cols-2 gap-1 rounded-[12px] p-1"
          style={{ backgroundColor: "var(--bg-elevated)" }}
        >
          <button
            type="button"
            onClick={() => onRangeModeChange("all")}
            className="tactile-press min-h-[40px] rounded-[9px] text-xs font-semibold"
            style={{
              backgroundColor: rangeMode === "all" ? "var(--bg-surface)" : "transparent",
              color: rangeMode === "all" ? "var(--text-primary)" : "var(--text-secondary)",
              boxShadow: rangeMode === "all" ? "var(--shadow-card)" : "none",
            }}
          >
            All Pages ({totalPages})
          </button>
          <button
            type="button"
            onClick={() => onRangeModeChange("custom")}
            className="tactile-press min-h-[40px] rounded-[9px] text-xs font-semibold"
            style={{
              backgroundColor: rangeMode === "custom" ? "var(--bg-surface)" : "transparent",
              color: rangeMode === "custom" ? "var(--text-primary)" : "var(--text-secondary)",
              boxShadow: rangeMode === "custom" ? "var(--shadow-card)" : "none",
            }}
          >
            Custom Pages
          </button>
        </div>

        {rangeMode === "custom" && (
          <div className="mt-2">
            <input
              type="text"
              value={customRangeInput}
              onChange={(e) => onCustomRangeChange(e.target.value)}
              placeholder={`e.g. 1-${Math.min(5, totalPages)}, ${totalPages}`}
              className="font-mono-tabular w-full rounded-[10px] border px-3 py-2.5 text-sm outline-none focus:ring-2"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: rangeError ? "var(--status-error-dot)" : "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            />
            {rangeError && (
              <p className="mt-1 text-xs font-medium" style={{ color: "var(--status-error-text)" }}>
                {rangeError}
              </p>
            )}
          </div>
        )}
      </div>

      {/* Color Mode */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
          Color Mode
        </label>
        <div
          className="grid grid-cols-3 gap-1 rounded-[12px] p-1"
          style={{ backgroundColor: "var(--bg-elevated)" }}
        >
          <button
            type="button"
            onClick={() => onColorModeChange("all_bw")}
            className="tactile-press flex min-h-[42px] items-center justify-center gap-1 rounded-[9px] text-xs font-semibold"
            style={{
              backgroundColor: colorMode === "all_bw" ? "var(--bg-surface)" : "transparent",
              color: colorMode === "all_bw" ? "var(--text-primary)" : "var(--text-secondary)",
              boxShadow: colorMode === "all_bw" ? "var(--shadow-card)" : "none",
            }}
          >
            <SelectionBackground size={14} />
            All B&amp;W
          </button>
          <button
            type="button"
            disabled={!config.supports_color}
            onClick={() => onColorModeChange("all_color")}
            className="tactile-press flex min-h-[42px] items-center justify-center gap-1 rounded-[9px] text-xs font-semibold disabled:opacity-40"
            style={{
              backgroundColor: colorMode === "all_color" ? "var(--bg-surface)" : "transparent",
              color: colorMode === "all_color" ? "var(--text-brand)" : "var(--text-secondary)",
              boxShadow: colorMode === "all_color" ? "var(--shadow-card)" : "none",
            }}
          >
            <Palette size={14} weight="bold" />
            All Color
          </button>
          <button
            type="button"
            disabled={!config.supports_color}
            onClick={() => onColorModeChange("custom")}
            className="tactile-press flex min-h-[42px] items-center justify-center gap-1 rounded-[9px] text-xs font-semibold disabled:opacity-40"
            style={{
              backgroundColor: colorMode === "custom" ? "var(--bg-surface)" : "transparent",
              color: colorMode === "custom" ? "var(--text-brand)" : "var(--text-secondary)",
              boxShadow: colorMode === "custom" ? "var(--shadow-card)" : "none",
            }}
          >
            Per-Page
          </button>
        </div>
        <div className="mt-1.5 flex items-center justify-between text-[11px]" style={{ color: "var(--text-secondary)" }}>
          <span>B&amp;W: <strong className="font-mono-tabular">{formatPhp(config.bw_price_per_page)}</strong>/pg</span>
          <span>
            Color:{" "}
            <strong className="font-mono-tabular">
              {config.supports_color ? `${formatPhp(config.color_price_per_page)}/pg` : "Disabled"}
            </strong>
          </span>
        </div>
      </div>

      {/* Copies Stepper */}
      <div className="flex items-center justify-between rounded-[14px] border px-3.5 py-2.5" style={{ borderColor: "var(--border-subtle)", backgroundColor: "var(--bg-well)" }}>
        <div>
          <div className="text-xs font-semibold" style={{ color: "var(--text-primary)" }}>
            Copies (Duplicate Sets)
          </div>
          <div className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
            1 to 99 sets
          </div>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            aria-label="Decrease copies"
            onClick={() => onCopiesChange(Math.max(1, copies - 1))}
            className="tactile-press flex h-10 w-10 items-center justify-center rounded-[10px] border bg-white"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
          >
            <Minus size={16} weight="bold" />
          </button>
          <span className="font-mono-tabular w-8 text-center text-base font-bold" style={{ color: "var(--text-primary)" }}>
            {copies}
          </span>
          <button
            type="button"
            aria-label="Increase copies"
            onClick={() => onCopiesChange(Math.min(99, copies + 1))}
            className="tactile-press flex h-10 w-10 items-center justify-center rounded-[10px] border bg-white"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
          >
            <Plus size={16} weight="bold" />
          </button>
        </div>
      </div>

      {/* Payment Channel */}
      <div>
        <label className="mb-1.5 block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
          Payment Method
        </label>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={() => onPaymentMethodChange("coins")}
            className="tactile-press flex flex-col items-start rounded-[12px] border p-3 text-left"
            style={{
              backgroundColor: paymentMethod === "coins" ? "var(--bg-highlight)" : "var(--bg-surface)",
              borderColor: paymentMethod === "coins" ? "var(--action-primary)" : "var(--border-subtle)",
            }}
          >
            <Coins size={18} weight="duotone" style={{ color: "var(--action-primary)" }} />
            <span className="mt-1 text-xs font-bold" style={{ color: "var(--text-primary)" }}>
              Walk-In Coins
            </span>
            <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
              Pay at kiosk (2-min)
            </span>
          </button>

          <button
            type="button"
            disabled={isOfflineCoinOnly}
            onClick={() => onPaymentMethodChange("cashless")}
            className="tactile-press flex flex-col items-start rounded-[12px] border p-3 text-left disabled:opacity-45"
            style={{
              backgroundColor: paymentMethod === "cashless" ? "var(--bg-highlight)" : "var(--bg-surface)",
              borderColor: paymentMethod === "cashless" ? "var(--action-primary)" : "var(--border-subtle)",
            }}
          >
            <CreditCard size={18} weight="duotone" style={{ color: "var(--action-primary)" }} />
            <span className="mt-1 text-xs font-bold" style={{ color: "var(--text-primary)" }}>
              Online E-Wallet
            </span>
            <span className="text-[11px]" style={{ color: "var(--text-secondary)" }}>
              {isOfflineCoinOnly ? "Offline coin-only" : "+1 Free Cover Sheet"}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
