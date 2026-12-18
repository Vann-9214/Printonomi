import { useEffect, useState } from "react";
import {
  Check,
  Clock,
  Copy,
  Eye,
  EyeSlash,
  LockSimple,
  XCircle,
} from "@phosphor-icons/react";
import type { OwnedJobRecord } from "@shared/contracts/types";
import { formatPhp } from "../lib/pageRange";

interface JobInventoryCardProps {
  job: OwnedJobRecord;
  onAction?: (
    pin: string,
    action: "cancel" | "mark_received" | "report_defect",
    note?: string,
  ) => Promise<void>;
}

function getStepIndex(status: OwnedJobRecord["status"]): number {
  if (status === "unpaid_staged") return 0;
  if (status === "queued") return 1;
  if (status === "printing" || status === "paused") return 2;
  if (status === "ready_for_pickup" || status === "done") return 3;
  return 0;
}

function getStatusHeadline(job: OwnedJobRecord): string {
  if (job.status === "unpaid_staged") return "Walk-In Staged (Enter PIN at Kiosk)";
  if (job.status === "queued") return "Paid & Queued (Waiting for Printer)";
  if (job.status === "printing") {
    return `Printing Now (${job.dispensed_sheets}/${job.expected_sheets} sheets)`;
  }
  if (job.status === "paused") return "Printing Paused (Kiosk Attention Needed)";
  return job.status;
}

function formatCountdown(expiresAt: string | null, nowMs: number): string | null {
  if (!expiresAt) return null;
  const diff = Math.max(0, Math.floor((Date.parse(expiresAt) - nowMs) / 1000));
  const m = String(Math.floor(diff / 60)).padStart(2, "0");
  const s = String(diff % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function JobInventoryCard({ job, onAction }: JobInventoryCardProps) {
  const [pinVisible, setPinVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!job.coin_window_expires_at || job.status !== "unpaid_staged") return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [job.coin_window_expires_at, job.status]);

  const countdown =
    job.status === "unpaid_staged" ? formatCountdown(job.coin_window_expires_at, nowMs) : null;
  const stepIndex = getStepIndex(job.status);
  const canCancel = job.status === "unpaid_staged" || job.status === "queued";
  const cancelLocked = job.status === "printing" || job.status === "paused";

  const copyPin = async () => {
    if (!job.job_pin) return;
    try {
      await navigator.clipboard.writeText(job.job_pin);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      // ignore clipboard errors
    }
  };

  const triggerAction = async (action: "cancel" | "mark_received" | "report_defect") => {
    if (!onAction || !job.job_pin) return;
    setBusy(true);
    try {
      let note: string | undefined;
      if (action === "report_defect") {
        const entered = window.prompt(
          "Describe the print defect (optional):",
          "Smudged ink or missing page",
        );
        if (entered === null) {
          setBusy(false);
          return;
        }
        note = entered;
      }
      await onAction(job.job_pin, action, note);
    } finally {
      setBusy(false);
    }
  };

  // =========================================================================
  // READY FOR PICK-UP EMERALD CARD (PC-04 Frame 426 & MOB-04 Frame 478)
  // =========================================================================
  if (job.status === "ready_for_pickup") {
    return (
      <div
        className="animate-enter rounded-[18px] border p-4 sm:p-5"
        style={{
          backgroundColor: "var(--status-ready-bg)",
          borderColor: "var(--palette-emerald-600)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h3
              className="font-mono-tabular text-lg font-bold tracking-tight sm:text-xl"
              style={{ color: "var(--status-ready-text)" }}
            >
              {job.queue_id} •{" "}
              <span className="font-sans">
                <span className="sm:hidden">Ready in Chute!</span>
                <span className="hidden sm:inline">Ready for Pick-Up in Storage Chute!</span>
              </span>
            </h3>
            <p
              className="mt-1 text-xs leading-relaxed"
              style={{ color: "var(--status-ready-text)" }}
            >
              File: <strong>{job.filename}</strong> • {job.expected_sheets} sheets •{" "}
              <span className="font-mono-tabular font-bold">{formatPhp(job.total_price)}</span> •
              Temporary PDF Auto-Purged (RA 10173)
            </p>
          </div>

          {onAction && job.job_pin && (
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerAction("mark_received")}
                className="tactile-press focus-ring inline-flex h-11 items-center justify-center gap-1.5 rounded-[10px] px-4 text-xs font-bold text-white sm:h-[38px]"
                style={{ backgroundColor: "var(--palette-emerald-600)" }}
              >
                <Check size={15} weight="bold" aria-hidden="true" />
                Mark Bundle Received
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerAction("report_defect")}
                className="tactile-press focus-ring inline-flex h-10 items-center justify-center rounded-[10px] border px-3.5 text-xs font-bold sm:h-[38px]"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: "var(--status-ready-border)",
                  color: "var(--palette-emerald-600)",
                }}
              >
                Report Defect
              </button>
            </div>
          )}
        </div>

        {job.defect_report_note && (
          <p className="mt-2.5 text-xs font-semibold" style={{ color: "var(--status-warn-text)" }}>
            Defect flagged: {job.defect_report_note}
          </p>
        )}
      </div>
    );
  }

  // =========================================================================
  // ACTIVE STAGED / QUEUED / PRINTING CARD (PC-04 Frame 416 & MOB-04 Frame 475)
  // =========================================================================
  const steps = [
    countdown ? `1. Staged (${countdown} Left)` : "1. Staged",
    "2. Paid & Queued",
    "3. Printing (Locks Cancel)",
    "4. Ready in Chute",
  ];

  return (
    <div
      className="animate-enter rounded-[18px] border p-4 sm:p-6"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--action-primary)",
        boxShadow: "var(--shadow-card)",
      }}
    >
      {/* Top Row: Queue ID + Status Headline | Amber Timer / Price Pill */}
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <h3
          className="text-base font-bold tracking-tight sm:text-[19px]"
          style={{ color: "var(--text-primary)" }}
        >
          <span className="font-mono-tabular">{job.queue_id}</span> •{" "}
          <span className="sm:hidden">
            {job.status === "unpaid_staged"
              ? `Staged (${formatPhp(job.total_price)} Due)`
              : getStatusHeadline(job)}
          </span>
          <span className="hidden sm:inline">{getStatusHeadline(job)}</span>
        </h3>

        {countdown ? (
          <span
            className="font-mono-tabular inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
            style={{
              backgroundColor: "var(--status-warn-bg)",
              borderColor: "var(--status-warn-dot)",
              color: "var(--status-warn-text)",
            }}
          >
            <Clock size={14} weight="bold" aria-hidden="true" />
            <span className="sm:hidden">{countdown} / 02:00 Left to Enter PIN</span>
            <span className="hidden sm:inline">
              {countdown} / 02:00 Coin Timer Active • {formatPhp(job.total_price)} Due
            </span>
          </span>
        ) : (
          <span
            className="font-mono-tabular inline-flex items-center rounded-full border px-3 py-1 text-xs font-bold"
            style={{
              backgroundColor: "var(--bg-highlight)",
              borderColor: "var(--palette-blue-100)",
              color: "var(--text-brand)",
            }}
          >
            {formatPhp(job.total_price)} •{" "}
            {job.payment_method === "coins" ? "Coins" : "Online E-Wallet"}
          </span>
        )}
      </div>

      {/* 4-Segment Horizontal Stepper Bar (PC-04 Frame 419 — Desktop & Tablet) */}
      <div
        className="mt-4 hidden grid-cols-4 gap-2 rounded-[12px] p-2 sm:grid"
        style={{ backgroundColor: "var(--bg-elevated)" }}
      >
        {steps.map((label, idx) => {
          const isCurrent = idx === stepIndex;
          const isPast = idx < stepIndex;
          return (
            <div
              key={label}
              className="flex h-[32px] items-center justify-center rounded-[8px] px-2 text-center text-[11px] font-semibold whitespace-nowrap"
              style={{
                backgroundColor: isCurrent ? "var(--action-primary)" : "var(--bg-surface)",
                color: isCurrent
                  ? "#ffffff"
                  : isPast
                    ? "var(--text-brand)"
                    : "var(--text-secondary)",
              }}
            >
              <span className="truncate">
                {isCurrent ? `● ${label}` : label}
              </span>
            </div>
          );
        })}
      </div>

      {/* Bottom File, Secret PIN Control & Cancel Row (PC-04 Frame 424 & MOB-04) */}
      <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3.5">
          <div className="text-xs sm:text-[13px]" style={{ color: "var(--text-primary)" }}>
            <span className="font-semibold">File: {job.filename}</span>{" "}
            <span className="font-mono-tabular" style={{ color: "var(--text-secondary)" }}>
              ({job.expected_sheets} sheets)
            </span>
          </div>

          {/* Inline Secret PIN Control (PC-04 & MOB-04) */}
          {job.job_pin && (
            <div
              className="flex items-center justify-between gap-2.5 rounded-[10px] border px-3 py-1.5"
              style={{
                backgroundColor: "var(--palette-slate-50)",
                borderColor: "var(--border-strong)",
              }}
            >
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Secret PIN
                </span>
                <span
                  className="font-mono-tabular text-sm font-bold tracking-[0.16em]"
                  style={{ color: "var(--text-primary)" }}
                >
                  {pinVisible ? job.job_pin : "••••••"}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setPinVisible((v) => !v)}
                  className="tactile-press focus-ring inline-flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-xs font-bold"
                  style={{
                    backgroundColor: "var(--bg-highlight)",
                    borderColor: "var(--border-sky)",
                    color: "var(--text-brand)",
                  }}
                >
                  <span className="icon-swap h-3.5 w-3.5" aria-hidden="true">
                    <Eye
                      size={14}
                      weight="bold"
                      className="icon-swap-layer absolute"
                      data-active={!pinVisible}
                    />
                    <EyeSlash
                      size={14}
                      weight="bold"
                      className="icon-swap-layer absolute"
                      data-active={pinVisible}
                    />
                  </span>
                  <span>{pinVisible ? "Hide PIN" : "Reveal PIN"}</span>
                </button>

                <button
                  type="button"
                  aria-label="Copy Secret Job PIN"
                  onClick={copyPin}
                  className="tactile-press focus-ring inline-flex h-8 w-8 items-center justify-center rounded-[8px] border"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: copied ? "var(--palette-emerald-600)" : "var(--text-brand)",
                  }}
                >
                  <span className="icon-swap h-3.5 w-3.5" aria-hidden="true">
                    <Copy
                      size={14}
                      weight="bold"
                      className="icon-swap-layer absolute"
                      data-active={!copied}
                    />
                    <Check
                      size={14}
                      weight="bold"
                      className="icon-swap-layer absolute"
                      data-active={copied}
                    />
                  </span>
                </button>
              </div>
            </div>
          )}

          {canCancel && (
            <span className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Cancellable until Printing starts
            </span>
          )}
        </div>

        {/* Right Action */}
        {onAction && job.job_pin && (
          <div className="flex items-center gap-2">
            {canCancel && (
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerAction("cancel")}
                className="tactile-press focus-ring inline-flex h-12 w-full items-center justify-center gap-1.5 rounded-[10px] border px-4 text-xs font-bold sm:h-[38px] sm:w-auto"
                style={{
                  backgroundColor: "var(--status-error-bg)",
                  borderColor: "var(--status-error-border)",
                  color: "var(--status-error-text)",
                }}
              >
                <XCircle size={15} weight="bold" aria-hidden="true" />
                <span className="sm:hidden">Cancel Staged Job</span>
                <span className="hidden sm:inline">Cancel Job</span>
              </button>
            )}
            {cancelLocked && (
              <span
                className="inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  color: "var(--text-secondary)",
                }}
              >
                <LockSimple size={14} weight="bold" aria-hidden="true" />
                Cancellation locked while printing
              </span>
            )}
          </div>
        )}
      </div>

      {job.defect_report_note && (
        <p className="mt-2.5 text-xs font-semibold" style={{ color: "var(--status-warn-text)" }}>
          Defect flagged: {job.defect_report_note}
        </p>
      )}
    </div>
  );
}
