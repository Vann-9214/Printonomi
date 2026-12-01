import { ArrowRight } from "@phosphor-icons/react";
import type { PaymentMethod } from "@shared/contracts/types";
import { formatPhp, type PriceSummary } from "../lib/pageRange";

interface PriceSummaryBarProps {
  summary: PriceSummary;
  bwRate: number;
  colorRate: number;
  copies: number;
  paymentMethod: PaymentMethod;
  disabled: boolean;
  submitting: boolean;
  onProceed: () => void;
}

export function PriceSummaryBar({
  summary,
  bwRate,
  colorRate,
  copies,
  paymentMethod,
  disabled,
  submitting,
  onProceed,
}: PriceSummaryBarProps) {
  return (
    <div
      className="rounded-[16px] border p-4"
      style={{
        backgroundColor: "var(--bg-highlight)",
        borderColor: "var(--border-sky)",
      }}
    >
      <div className="space-y-1.5 text-xs" style={{ color: "var(--text-secondary)" }}>
        <div className="flex items-center justify-between">
          <span>
            B&amp;W ({summary.bwCount} pg × {formatPhp(bwRate)} × {copies})
          </span>
          <span className="font-mono-tabular font-semibold" style={{ color: "var(--text-primary)" }}>
            {formatPhp(summary.bwSubtotal)}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>
            Color ({summary.colorCount} pg × {formatPhp(colorRate)} × {copies})
          </span>
          <span className="font-mono-tabular font-semibold" style={{ color: "var(--text-primary)" }}>
            {formatPhp(summary.colorSubtotal)}
          </span>
        </div>
        {summary.coverSheetCount > 0 && (
          <div className="flex items-center justify-between">
            <span>Queue ID Cover Sheet (Remote Chute)</span>
            <span className="font-mono-tabular font-semibold" style={{ color: "var(--status-ready-text)" }}>
              FREE (+1 sheet)
            </span>
          </div>
        )}
      </div>

      <div
        className="my-3 flex items-baseline justify-between border-t pt-3"
        style={{ borderColor: "var(--border-sky)" }}
      >
        <div>
          <div className="text-xs font-semibold" style={{ color: "var(--text-brand)" }}>
            Total Estimate
          </div>
          <div className="font-mono-tabular text-[11px]" style={{ color: "var(--text-secondary)" }}>
            {summary.expectedSheets} total sheet{summary.expectedSheets === 1 ? "" : "s"}
          </div>
        </div>
        <div className="font-mono-tabular text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
          {formatPhp(summary.totalPrice)}
        </div>
      </div>

      <button
        type="button"
        disabled={disabled || submitting}
        onClick={onProceed}
        className="tactile-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
        style={{
          backgroundColor: "var(--action-primary)",
          boxShadow: "var(--shadow-soft-button)",
        }}
      >
        <span>
          {submitting
            ? "Staging Job..."
            : paymentMethod === "cashless"
              ? `Continue to E-Wallet • ${formatPhp(summary.totalPrice)}`
              : `Generate Walk-In Ticket • ${formatPhp(summary.totalPrice)}`}
        </span>
        <ArrowRight size={17} weight="bold" />
      </button>
    </div>
  );
}
