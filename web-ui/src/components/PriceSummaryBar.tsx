import { ArrowRight } from "@phosphor-icons/react";
import { formatPhp, type PriceSummary } from "../lib/pageRange";

interface PriceSummaryBarProps {
  summary: PriceSummary;
  bwRate: number;
  colorRate: number;
  copies: number;
  disabled: boolean;
  submitting: boolean;
  onProceed: () => void;
  variant?: "desktop" | "mobile-sticky";
}

export function PriceSummaryBar({
  summary,
  bwRate,
  colorRate,
  copies,
  disabled,
  submitting,
  onProceed,
  variant = "desktop",
}: PriceSummaryBarProps) {
  const bwSetPrice = summary.bwCount * bwRate;
  const colorSetPrice = summary.colorCount * colorRate;
  const docSheets = summary.selectedCount * copies;

  // MOB-02 Fixed Soft-Sky Sticky Checkout Bar (84px)
  if (variant === "mobile-sticky") {
    return (
      <div
        className="fixed right-0 bottom-0 left-0 z-40 flex h-[84px] items-center justify-between gap-3 border-t px-4 md:hidden"
        style={{
          backgroundColor: "var(--bg-highlight)",
          borderColor: "var(--palette-blue-100)",
          boxShadow: "0 -4px 16px rgba(2, 78, 125, 0.08)",
        }}
      >
        <div>
          <div
            className="font-mono-tabular text-[11px] font-medium"
            style={{ color: "var(--text-secondary)" }}
          >
            {docSheets} A4 sheet{docSheets === 1 ? "" : "s"} • {copies} cop
            {copies === 1 ? "y" : "ies"}
          </div>
          <div
            className="font-mono-tabular text-2xl leading-tight font-bold"
            style={{ color: "var(--text-brand)" }}
          >
            {formatPhp(summary.totalPrice)}
          </div>
        </div>

        <button
          type="button"
          disabled={disabled || submitting}
          onClick={onProceed}
          className="tactile-press focus-ring inline-flex h-[50px] items-center justify-center gap-2 rounded-[10px] px-5 text-sm font-bold text-white disabled:opacity-50"
          style={{
            backgroundColor: "var(--action-primary)",
            boxShadow: "var(--shadow-soft-button)",
          }}
        >
          <span>{submitting ? "Loading..." : "Checkout"}</span>
          <ArrowRight size={17} weight="bold" aria-hidden="true" />
        </button>
      </div>
    );
  }

  // PC-02 Soft-Sky Bottom Checkout Dock (Frame 379)
  return (
    <div
      className="rounded-[16px] border p-4"
      style={{
        backgroundColor: "var(--bg-highlight)",
        borderColor: "var(--palette-blue-100)",
      }}
    >
      <div className="space-y-1 text-xs">
        <div className="font-mono-tabular" style={{ color: "var(--text-secondary)" }}>
          {summary.bwCount} B&amp;W × {formatPhp(bwRate)} ({formatPhp(bwSetPrice)}) +{" "}
          {summary.colorCount} Color × {formatPhp(colorRate)} ({formatPhp(colorSetPrice)})
        </div>
        <div
          className="font-mono-tabular font-semibold"
          style={{ color: "var(--text-brand)" }}
        >
          1 Set = {formatPhp(summary.perCopyTotal)} × {copies} Cop
          {copies === 1 ? "y" : "ies"} = {docSheets} A4 Sheets
        </div>
      </div>

      <div
        className="my-3 flex items-baseline justify-between border-t pt-3"
        style={{ borderColor: "var(--palette-blue-100)" }}
      >
        <span className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
          Total Due
        </span>
        <span
          className="font-mono-tabular text-[28px] leading-none font-bold"
          style={{ color: "var(--text-brand)" }}
        >
          {formatPhp(summary.totalPrice)}
        </span>
      </div>

      <button
        type="button"
        disabled={disabled || submitting}
        onClick={onProceed}
        className="tactile-press focus-ring flex h-[50px] w-full items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-bold text-white disabled:opacity-50"
        style={{
          backgroundColor: "var(--action-primary)",
          boxShadow: "var(--shadow-soft-button)",
        }}
      >
        <span>
          {submitting
            ? "Preparing Checkout..."
            : `Proceed to Checkout • ${formatPhp(summary.totalPrice)}`}
        </span>
        <ArrowRight size={17} weight="bold" aria-hidden="true" />
      </button>
    </div>
  );
}
