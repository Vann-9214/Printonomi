import { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  CreditCard,
  ShieldCheck,
  XCircle,
} from "@phosphor-icons/react";
import type {
  EWalletProvider,
  OwnedJobRecord,
  StagePreviewRequest,
} from "@shared/contracts/types";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import { formatPhp, type PriceSummary } from "../lib/pageRange";
import { getStagedPdfFile, removeStagedPdfBuffer } from "../lib/indexedDbStaging";

interface CheckoutLocationState {
  mode: "coins_ticket" | "cashless_prepay";
  job?: OwnedJobRecord;
  stagingKey?: string;
  rawFile?: File | null;
  draft?: StagePreviewRequest;
  summary?: PriceSummary;
}

const EWALLETS: EWalletProvider[] = ["E-Wallet 1", "E-Wallet 2", "E-Wallet 3"];

export function CheckoutPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { rememberTicket, refreshAll } = useAuth();
  const state = location.state as CheckoutLocationState | null;

  const [provider, setProvider] = useState<EWalletProvider>("E-Wallet 1");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!state) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center">
        <div className="surface-card p-8">
          <h1 className="text-lg font-bold">No active checkout session</h1>
          <p className="mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>
            Upload and configure a PDF in Print Studio first.
          </p>
          <button
            type="button"
            onClick={() => navigate("/studio")}
            className="tactile-press mt-5 inline-flex min-h-[44px] items-center gap-2 rounded-[10px] px-5 text-sm font-bold text-white"
            style={{ backgroundColor: "var(--action-primary)" }}
          >
            Go to Print Studio
          </button>
        </div>
      </div>
    );
  }

  // PC-03A / MOB-03A: Walk-In Coin Two-Code Ticket
  if (state.mode === "coins_ticket" && state.job) {
    const job = state.job;
    const handleStartAndGo = async () => {
      if (!job.job_pin) return;
      setBusy(true);
      try {
        await apiClient.startCoinWindow(job.job_pin);
        await refreshAll();
        navigate("/my-jobs");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Could not start 2-minute window.");
      } finally {
        setBusy(false);
      }
    };

    const handleCancelNow = async () => {
      if (!job.job_pin) return;
      setBusy(true);
      try {
        await apiClient.performJobAction(job.job_pin, "cancel");
        await refreshAll();
        navigate("/studio");
      } catch (err) {
        setError(err instanceof Error ? err.message : "Cancel failed.");
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="mx-auto max-w-xl px-4 py-8 pb-24">
        <div className="surface-card animate-enter p-6 sm:p-7">
          <div className="flex items-center justify-between gap-2">
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
              style={{
                backgroundColor: "var(--status-warn-bg)",
                borderColor: "var(--status-warn-border)",
                color: "var(--status-warn-text)",
              }}
            >
              <Clock size={14} weight="bold" />
              Walk-In Coin Ticket • Unpaid
            </span>
            <span className="font-mono-tabular text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              {formatPhp(job.total_price)}
            </span>
          </div>

          <h1 className="mt-4 text-2xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Your Two-Code Print Ticket
          </h1>
          <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-secondary)" }}>
            Walk up to the Printonomi touchscreen and enter your <strong>Private 6-Char Job PIN</strong>{" "}
            to insert coins. Your PDF stays private and never appears on public boards.
          </p>

          {/* Two-Code Cards */}
          <div className="mt-5 grid grid-cols-2 gap-3">
            <div className="surface-well p-4 text-center">
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
                Public Queue ID
              </div>
              <div className="font-mono-tabular mt-1.5 text-2xl font-bold" style={{ color: "var(--text-brand)" }}>
                {job.queue_id}
              </div>
              <div className="mt-1 text-[10px]" style={{ color: "var(--text-secondary)" }}>
                Shown on public screen
              </div>
            </div>

            <div
              className="rounded-[14px] border p-4 text-center"
              style={{
                backgroundColor: "var(--bg-highlight)",
                borderColor: "var(--action-primary)",
              }}
            >
              <div className="text-[11px] font-semibold uppercase tracking-wider" style={{ color: "var(--text-brand)" }}>
                Private Job PIN
              </div>
              <div className="font-mono-tabular mt-1.5 text-2xl font-bold tracking-[0.15em]" style={{ color: "var(--text-primary)" }}>
                {job.job_pin}
              </div>
              <button
                type="button"
                onClick={async () => {
                  if (!job.job_pin) return;
                  await navigator.clipboard.writeText(job.job_pin).catch(() => {});
                  setCopied(true);
                  window.setTimeout(() => setCopied(false), 1500);
                }}
                className="mt-1 inline-flex items-center gap-1 text-[11px] font-semibold"
                style={{ color: "var(--action-primary)" }}
              >
                {copied ? <Check size={12} weight="bold" /> : <Copy size={12} />}
                {copied ? "Copied PIN" : "Copy PIN"}
              </button>
            </div>
          </div>

          <div
            className="mt-5 rounded-[14px] border p-3.5 text-xs leading-relaxed"
            style={{
              backgroundColor: "var(--status-warn-bg)",
              borderColor: "var(--status-warn-border)",
              color: "var(--status-warn-text)",
            }}
          >
            <strong>2-Minute Walk-In Policy:</strong> Clicking below starts your{" "}
            <span className="font-mono-tabular font-bold">02:00</span> staging timer (resets to 02:00 on
            every coin inserted). Unpaid jobs expire automatically and purge your PDF. Cancellation locks
            once printing begins.
          </div>

          {error && (
            <p className="mt-3 text-xs font-semibold" style={{ color: "var(--status-error-text)" }}>
              {error}
            </p>
          )}

          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={busy}
              onClick={handleCancelNow}
              className="tactile-press inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-[10px] border px-4 text-sm font-semibold"
              style={{
                backgroundColor: "var(--status-error-bg)",
                borderColor: "var(--status-error-border)",
                color: "var(--status-error-text)",
              }}
            >
              <XCircle size={17} weight="bold" />
              Cancel Job Now
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={handleStartAndGo}
              className="tactile-press flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-bold text-white"
              style={{
                backgroundColor: "var(--action-primary)",
                boxShadow: "var(--shadow-soft-button)",
              }}
            >
              <span>Go to My Jobs (Starts 2-Min Timer)</span>
              <ArrowRight size={17} weight="bold" />
            </button>
          </div>
        </div>
      </div>
    );
  }

  // PC-03B / MOB-03B: Pre-Payment Online E-Wallet Sandbox
  const draft = state.draft!;
  const summary = state.summary!;

  const handleConfirmEWallet = async () => {
    setBusy(true);
    setError(null);
    try {
      const stagedFile =
        state.rawFile || (state.stagingKey ? await getStagedPdfFile(state.stagingKey) : null);

      const paidJob = await apiClient.stagePreview({
        ...draft,
        payment_method: "cashless",
        ewallet_provider: provider,
        mark_paid: true,
      });

      if (stagedFile) {
        await apiClient.dispatchPrintPdf(paidJob.job_id, stagedFile);
      }
      if (state.stagingKey) {
        await removeStagedPdfBuffer(state.stagingKey);
      }
      rememberTicket(paidJob);
      await refreshAll();
      navigate("/my-jobs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Payment failed.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mx-auto max-w-xl px-4 py-8 pb-24">
      <div className="surface-card animate-enter p-6 sm:p-7">
        <div className="flex items-center justify-between gap-2">
          <span
            className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
            style={{
              backgroundColor: "var(--bg-highlight)",
              borderColor: "var(--border-sky)",
              color: "var(--text-brand)",
            }}
          >
            <CreditCard size={14} weight="bold" />
            Online E-Wallet • Unpaid
          </span>
          <span className="font-mono-tabular text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            {formatPhp(summary.totalPrice)} Due
          </span>
        </div>

        <h1 className="mt-4 text-2xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
          Pay via Online E-Wallet
        </h1>
        <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
          {draft.filename} • {summary.bwCount} B&amp;W, {summary.colorCount} Color × {draft.copies} cop
          {draft.copies === 1 ? "y" : "ies"} + <strong>1 Free Queue ID Cover Sheet</strong> (
          <span className="font-mono-tabular">{summary.expectedSheets}</span> sheets total).
        </p>

        {/* Sandbox Provider Selector */}
        <div className="mt-5">
          <label className="mb-2 block text-xs font-semibold uppercase tracking-wider" style={{ color: "var(--text-secondary)" }}>
            Select Sandbox E-Wallet Provider
          </label>
          <div className="grid grid-cols-3 gap-2.5">
            {EWALLETS.map((wallet) => {
              const active = provider === wallet;
              return (
                <button
                  key={wallet}
                  type="button"
                  onClick={() => setProvider(wallet)}
                  className="tactile-press flex min-h-[54px] flex-col items-center justify-center rounded-[12px] border px-2 py-2.5 text-xs font-bold"
                  style={{
                    backgroundColor: active ? "var(--bg-highlight)" : "var(--bg-surface)",
                    borderColor: active ? "var(--action-primary)" : "var(--border-subtle)",
                    color: active ? "var(--text-brand)" : "var(--text-primary)",
                  }}
                >
                  <CreditCard size={18} weight={active ? "fill" : "duotone"} />
                  <span className="mt-1">{wallet}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div
          className="mt-5 flex items-start gap-2.5 rounded-[14px] border p-3.5 text-xs leading-relaxed"
          style={{
            backgroundColor: "var(--bg-well)",
            borderColor: "var(--border-subtle)",
            color: "var(--text-secondary)",
          }}
        >
          <ShieldCheck size={18} weight="duotone" className="mt-0.5 shrink-0" style={{ color: "var(--action-primary)" }} />
          <span>
            Your PDF remains staged locally in your browser until payment succeeds. Once verified, you will
            be redirected straight to <strong>My Jobs</strong> and your job enters the paid FIFO queue.
          </span>
        </div>

        {error && (
          <p className="mt-3 text-xs font-semibold" style={{ color: "var(--status-error-text)" }}>
            {error}
          </p>
        )}

        <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            disabled={busy}
            onClick={() => navigate("/studio")}
            className="tactile-press inline-flex min-h-[48px] items-center justify-center gap-1.5 rounded-[10px] border bg-white px-4 text-sm font-semibold"
            style={{ borderColor: "var(--border-subtle)", color: "var(--text-primary)" }}
          >
            <ArrowLeft size={16} weight="bold" />
            Back to Studio
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={handleConfirmEWallet}
            className="tactile-press flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-bold text-white"
            style={{
              backgroundColor: "var(--action-primary)",
              boxShadow: "var(--shadow-soft-button)",
            }}
          >
            <span>
              {busy
                ? "Verifying Payment..."
                : `Proceed to ${provider} Payment • ${formatPhp(summary.totalPrice)}`}
            </span>
            <ArrowRight size={17} weight="bold" />
          </button>
        </div>
      </div>
    </div>
  );
}
