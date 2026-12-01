import { useEffect, useState } from "react";
import {
  Check,
  CheckCircle,
  Clock,
  Copy,
  Eye,
  EyeSlash,
  FilePdf,
  Flag,
  LockSimple,
  ShieldCheck,
  XCircle,
} from "@phosphor-icons/react";
import type { OwnedJobRecord } from "@shared/contracts/types";
import { formatPhp } from "../lib/pageRange";

interface JobInventoryCardProps {
  job: OwnedJobRecord;
  isHistory?: boolean;
  onAction?: (pin: string, action: "cancel" | "mark_received" | "report_defect", note?: string) => Promise<void>;
}

const STEP_LABELS = ["Staged", "Queued", "Printing", "Ready"];

function getStepIndex(status: OwnedJobRecord["status"]): number {
  if (status === "unpaid_staged") return 0;
  if (status === "queued") return 1;
  if (status === "printing" || status === "paused") return 2;
  if (status === "ready_for_pickup" || status === "done") return 3;
  return 0;
}

function formatCountdown(expiresAt: string | null, nowMs: number): string | null {
  if (!expiresAt) return null;
  const diff = Math.max(0, Math.floor((Date.parse(expiresAt) - nowMs) / 1000));
  const m = String(Math.floor(diff / 60)).padStart(2, "0");
  const s = String(diff % 60).padStart(2, "0");
  return `${m}:${s}`;
}

export function JobInventoryCard({ job, isHistory = false, onAction }: JobInventoryCardProps) {
  const [pinVisible, setPinVisible] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (!job.coin_window_expires_at || job.status !== "unpaid_staged") return;
    const id = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [job.coin_window_expires_at, job.status]);

  const countdown = job.status === "unpaid_staged" ? formatCountdown(job.coin_window_expires_at, nowMs) : null;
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
        const entered = window.prompt("Describe the print defect (optional):", "Smudged ink or missing page");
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

  if (isHistory) {
    return (
      <div className="surface-card flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
        <div className="flex min-w-0 items-center gap-3">
          <div
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[10px]"
            style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
          >
            <FilePdf size={20} weight="duotone" />
          </div>
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="font-mono-tabular text-xs font-bold" style={{ color: "var(--text-brand)" }}>
                {job.queue_id}
              </span>
              <span className="truncate text-sm font-semibold" style={{ color: "var(--text-primary)" }}>
                {job.filename}
              </span>
            </div>
            <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs" style={{ color: "var(--text-secondary)" }}>
              <span>
                {job.bw_pages_count} B&amp;W • {job.color_pages_count} Color • ×{job.copies}
              </span>
              <span className="font-mono-tabular font-semibold" style={{ color: "var(--text-primary)" }}>
                {formatPhp(job.total_price)}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <span
            className="inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold"
            style={{
              backgroundColor: "var(--status-ready-bg)",
              borderColor: "var(--status-ready-border)",
              color: "var(--status-ready-text)",
            }}
          >
            <ShieldCheck size={13} weight="fill" />
            PDF Purged
          </span>
          <span
            className="rounded-full px-2.5 py-0.5 text-[11px] font-semibold capitalize"
            style={{
              backgroundColor:
                job.status === "done" ? "var(--bg-highlight)" : "var(--bg-elevated)",
              color: job.status === "done" ? "var(--text-brand)" : "var(--text-secondary)",
            }}
          >
            {job.status}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="surface-card animate-enter p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex min-w-0 items-start gap-3">
          <div
            className="flex h-11 w-11 shrink-0 items-center justify-center rounded-[12px]"
            style={{
              backgroundColor: "var(--bg-highlight)",
              border: "1px solid var(--border-sky)",
              color: "var(--action-primary)",
            }}
          >
            <FilePdf size={22} weight="duotone" />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="font-mono-tabular rounded-[8px] px-2 py-0.5 text-xs font-bold text-white"
                style={{ backgroundColor: "var(--action-primary)" }}
              >
                {job.queue_id}
              </span>
              <h3 className="truncate text-sm font-bold sm:text-base" style={{ color: "var(--text-primary)" }}>
                {job.filename}
              </h3>
            </div>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              {job.bw_pages_count} B&amp;W • {job.color_pages_count} Color • {job.copies} cop
              {job.copies === 1 ? "y" : "ies"} •{" "}
              <span className="font-mono-tabular font-bold" style={{ color: "var(--text-primary)" }}>
                {formatPhp(job.total_price)}
              </span>{" "}
              ({job.payment_method === "coins" ? "Walk-In Coins" : "Online E-Wallet"})
            </p>
          </div>
        </div>

        {/* Status / Timer Pill */}
        {countdown && (
          <span
            className="font-mono-tabular inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
            style={{
              backgroundColor: "var(--status-warn-bg)",
              borderColor: "var(--status-warn-border)",
              color: "var(--status-warn-text)",
            }}
          >
            <Clock size={14} weight="bold" />
            {countdown} / 02:00
          </span>
        )}
        {job.status === "ready_for_pickup" && (
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
            style={{
              backgroundColor: "var(--status-ready-bg)",
              borderColor: "var(--status-ready-border)",
              color: "var(--status-ready-text)",
            }}
          >
            <CheckCircle size={14} weight="fill" />
            Ready in Chute
          </span>
        )}
      </div>

      {/* 4-Step Live Tracker */}
      <div className="mt-4 grid grid-cols-4 gap-2">
        {STEP_LABELS.map((label, idx) => {
          const done = idx <= stepIndex;
          return (
            <div key={label} className="space-y-1">
              <div
                className="h-1.5 w-full rounded-full"
                style={{
                  backgroundColor: done ? "var(--action-primary)" : "var(--bg-elevated)",
                }}
              />
              <div
                className="text-[11px] font-semibold"
                style={{ color: done ? "var(--text-brand)" : "var(--text-secondary)" }}
              >
                {label}
              </div>
            </div>
          );
        })}
      </div>

      {/* Private Job PIN Strip */}
      {job.job_pin && (
        <div
          className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-3.5 py-2.5"
          style={{ backgroundColor: "var(--bg-well)", borderColor: "var(--border-subtle)" }}
        >
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              Private Job PIN:
            </span>
            <span className="font-mono-tabular text-base font-bold tracking-[0.18em]" style={{ color: "var(--text-primary)" }}>
              {pinVisible ? job.job_pin : "••••••"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPinVisible((v) => !v)}
              className="tactile-press inline-flex min-h-[34px] items-center gap-1 rounded-[8px] border bg-white px-2.5 text-xs font-semibold"
              style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
            >
              {pinVisible ? <EyeSlash size={14} /> : <Eye size={14} />}
              {pinVisible ? "Hide" : "Reveal"}
            </button>
            <button
              type="button"
              onClick={copyPin}
              className="tactile-press inline-flex min-h-[34px] items-center gap-1 rounded-[8px] border bg-white px-2.5 text-xs font-semibold"
              style={{ borderColor: "var(--border-subtle)", color: "var(--text-brand)" }}
            >
              {copied ? <Check size={14} weight="bold" /> : <Copy size={14} />}
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
        </div>
      )}

      {/* Actions */}
      {onAction && job.job_pin && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            {canCancel && (
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerAction("cancel")}
                className="tactile-press inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border px-3.5 text-xs font-semibold"
                style={{
                  backgroundColor: "var(--status-error-bg)",
                  borderColor: "var(--status-error-border)",
                  color: "var(--status-error-text)",
                }}
              >
                <XCircle size={15} weight="bold" />
                Cancel Job
              </button>
            )}
            {cancelLocked && (
              <span
                className="inline-flex items-center gap-1.5 rounded-[10px] px-3 py-2 text-xs font-medium"
                style={{ backgroundColor: "var(--bg-elevated)", color: "var(--text-secondary)" }}
              >
                <LockSimple size={14} weight="bold" />
                Printing started — cancellation locked ({job.dispensed_sheets}/{job.expected_sheets} sheets)
              </span>
            )}
            {job.status === "ready_for_pickup" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerAction("mark_received")}
                className="tactile-press inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] px-4 text-xs font-bold text-white"
                style={{ backgroundColor: "var(--palette-emerald-600)" }}
              >
                <CheckCircle size={15} weight="bold" />
                Mark Received
              </button>
            )}
          </div>

          {(job.status === "ready_for_pickup" || job.status === "printing") && (
            <button
              type="button"
              disabled={busy}
              onClick={() => triggerAction("report_defect")}
              className="tactile-press inline-flex min-h-[38px] items-center gap-1 rounded-[10px] border px-3 text-xs font-semibold"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--border-subtle)",
                color: "var(--text-secondary)",
              }}
            >
              <Flag size={14} />
              Report Defect
            </button>
          )}
        </div>
      )}

      {job.defect_report_note && (
        <p className="mt-2.5 text-xs font-medium" style={{ color: "var(--status-warn-text)" }}>
          Defect flagged: {job.defect_report_note}
        </p>
      )}
    </div>
  );
}
