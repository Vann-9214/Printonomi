import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Clock,
  Copy,
  Info,
  XCircle,
} from "@phosphor-icons/react";
import type {
  EWalletProvider,
  OwnedJobRecord,
  PaymentMethod,
  StagePreviewRequest,
} from "@shared/contracts/types";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import { formatPhp, type PriceSummary } from "../lib/pageRange";
import { getStagedPdfFile, removeStagedPdfBuffer } from "../lib/indexedDbStaging";

interface CheckoutLocationState {
  mode?: "coins_ticket" | "cashless_prepay";
  job?: OwnedJobRecord;
  stagingKey?: string;
  rawFile?: File | null;
  draft?: StagePreviewRequest;
  summary?: PriceSummary;
}

const EWALLETS: Array<{ name: EWalletProvider; subtitle: string; shortSub: string }> = [
  { name: "E-Wallet 1", subtitle: "Sandbox Option 1", shortSub: "Sandbox 1" },
  { name: "E-Wallet 2", subtitle: "Sandbox Option 2", shortSub: "Sandbox 2" },
  { name: "E-Wallet 3", subtitle: "Sandbox Option 3", shortSub: "Sandbox 3" },
];

export function CheckoutPreviewPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const { user, publicQueue, rememberTicket, refreshAll } = useAuth();
  const state = location.state as CheckoutLocationState | null;

  const isGuest = !user;
  const isOfflineCoinOnly = publicQueue.machine_status === "offline_coin_only";
  const canUseOnline = !isGuest && !isOfflineCoinOnly;

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(() => {
    if (state?.mode === "cashless_prepay" && canUseOnline) return "cashless";
    return "coins";
  });
  const [stagedJob, setStagedJob] = useState<OwnedJobRecord | null>(state?.job ?? null);
  const [stagingCoinJob, setStagingCoinJob] = useState(false);
  const [provider, setProvider] = useState<EWalletProvider>("E-Wallet 1");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stageAttemptedRef = useRef(false);

  // Lazily create Walk-In Coin ticket once when Coins channel is active and no job exists yet
  useEffect(() => {
    if (!state?.draft || paymentMethod !== "coins" || stagedJob || stageAttemptedRef.current) {
      return;
    }
    stageAttemptedRef.current = true;
    setStagingCoinJob(true);
    setError(null);
    void apiClient
      .stagePreview({
        ...state.draft,
        payment_method: "coins",
        mark_paid: false,
      })
      .then((job) => {
        setStagedJob(job);
        rememberTicket(job);
        return refreshAll();
      })
      .catch((err) => {
        stageAttemptedRef.current = false;
        setError(err instanceof Error ? err.message : "Could not generate walk-in ticket.");
      })
      .finally(() => {
        setStagingCoinJob(false);
      });
  }, [paymentMethod, stagedJob, state?.draft, rememberTicket, refreshAll]);

  if (!state || (!state.draft && !state.job)) {
    return (
      <div
        className="flex min-h-dvh items-center justify-center px-4 py-8 lg:h-full lg:min-h-0"
        style={{ backgroundImage: "var(--bg-scrim)" }}
      >
        <div
          className="w-full max-w-md rounded-[24px] border p-8 text-center"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-strong)",
            boxShadow: "var(--shadow-modal)",
          }}
        >
          <h1 className="heading-balance text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            No active checkout session
          </h1>
          <p className="body-pretty mt-2 text-sm" style={{ color: "var(--text-secondary)" }}>
            Upload and configure an A4 PDF in Print Studio first.
          </p>
          <button
            type="button"
            onClick={() => navigate("/studio")}
            className="tactile-press focus-ring mt-5 inline-flex h-12 items-center gap-2 rounded-[10px] px-5 text-sm font-bold text-white"
            style={{
              backgroundColor: "var(--action-primary)",
              boxShadow: "var(--shadow-soft-button)",
            }}
          >
            Go to Print Studio
          </button>
        </div>
      </div>
    );
  }

  const draft = state.draft;
  const summary = state.summary;
  const docSheets =
    summary
      ? summary.selectedCount * (draft?.copies ?? 1)
      : (stagedJob?.expected_sheets ?? 0);
  const totalPrice = summary?.totalPrice ?? stagedJob?.total_price ?? 0;
  const bwCount = summary?.bwCount ?? stagedJob?.bw_pages_count ?? 0;
  const colorCount = summary?.colorCount ?? stagedJob?.color_pages_count ?? 0;
  const copies = draft?.copies ?? stagedJob?.copies ?? 1;
  const filename = draft?.filename ?? stagedJob?.filename ?? "Document.pdf";

  const shortOwnerLabel = user
    ? `Linked to ${user.display_name.split(" ")[0]}${
        user.display_name.split(" ")[1] ? ` ${user.display_name.split(" ")[1][0]}.` : ""
      }`
    : "Guest Mode (No Account)";

  const copyPin = async (pin?: string) => {
    if (!pin) return;
    await navigator.clipboard.writeText(pin).catch(() => {});
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1600);
  };

  const handleStartAndGo = async () => {
    if (!stagedJob?.job_pin) return;
    setBusy(true);
    setError(null);
    try {
      await apiClient.startCoinWindow(stagedJob.job_pin);
      await refreshAll();
      navigate("/my-jobs");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not start 2-minute window.");
    } finally {
      setBusy(false);
    }
  };

  const handleCancelNow = async () => {
    setBusy(true);
    setError(null);
    try {
      if (stagedJob?.job_pin) {
        await apiClient.performJobAction(stagedJob.job_pin, "cancel");
        await refreshAll();
      }
      if (state.stagingKey) {
        await removeStagedPdfBuffer(state.stagingKey);
      }
      navigate("/studio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cancel failed.");
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmEWallet = async () => {
    if (!draft) return;
    setBusy(true);
    setError(null);
    try {
      // If a walk-in preview was created before switching to online, clean it up first
      if (stagedJob?.job_pin && stagedJob.status === "unpaid_staged") {
        await apiClient.performJobAction(stagedJob.job_pin, "cancel").catch(() => {});
      }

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

  // =========================================================================
  // RENDER: PC-03A / PC-03B / PC-G3 & MOB-03A / MOB-03B / MOB-G3
  // =========================================================================
  const isOnlineView = paymentMethod === "cashless" && canUseOnline && Boolean(draft);
  const onlineTotalSheets = docSheets + 1;

  return (
    <div
      className="flex min-h-dvh items-start justify-center px-4 py-4 sm:items-center sm:px-6 lg:h-full lg:min-h-0 lg:py-4"
      style={{ backgroundImage: "var(--bg-scrim)" }}
    >
      <div
        className="animate-enter w-full max-w-[860px] rounded-[22px] border p-5 sm:p-6 lg:max-h-full lg:overflow-y-auto"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-strong)",
          boxShadow: "var(--shadow-modal)",
        }}
      >
        {/* Top Modal Header (PC-03A Frame 383 / PC-03B Frame 601) */}
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1
              className="heading-balance text-xl font-bold tracking-tight sm:text-[24px]"
              style={{ color: "var(--text-primary)" }}
            >
              {isOnlineView ? (
                <>
                  <span className="sm:hidden">Checkout • Pay via Online</span>
                  <span className="hidden sm:inline">
                    Checkout — Pay via Online (E-Wallet Sandbox)
                  </span>
                </>
              ) : (
                <>
                  <span className="sm:hidden">Payment Finalized • Print Ticket</span>
                  <span className="hidden sm:inline">
                    Payment Finalized — Your Two-Code Print Ticket
                  </span>
                </>
              )}
            </h1>
            <p className="mt-1 text-xs sm:text-[13px]" style={{ color: "var(--text-secondary)" }}>
              {isOnlineView
                ? `${docSheets} Document Sheets + 1 Free Cover Sheet = ${onlineTotalSheets} Total Sheets • Unpaid (Select Provider Below)`
                : `${bwCount} B&W, ${colorCount} Color × ${copies} Cop${copies === 1 ? "y" : "ies"} = ${docSheets} Sheets • ${shortOwnerLabel}`}
            </p>
          </div>

          <span
            className="font-mono-tabular inline-flex h-[34px] shrink-0 items-center rounded-[10px] border px-3.5 text-xs font-bold sm:text-sm"
            style={{
              backgroundColor: "var(--bg-highlight)",
              borderColor: "var(--palette-blue-100)",
              color: "var(--text-brand)",
            }}
          >
            {isOnlineView ? `${formatPhp(totalPrice)} Due (Unpaid)` : `${formatPhp(totalPrice)} Due`}
          </span>
        </div>

        {/* In-Checkout Payment Channel Selector (PC-03A/03B & PC-G3) */}
        <div className="mt-3.5">
          {canUseOnline && draft ? (
            <>
              {/* Desktop Side-by-Side Payment Channel Cards */}
              <div className="hidden grid-cols-2 gap-3.5 sm:grid">
                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod("coins");
                    setError(null);
                  }}
                  className="tab-pill-transition focus-ring rounded-[14px] border p-4 text-left"
                  style={{
                    backgroundColor:
                      !isOnlineView ? "var(--bg-highlight)" : "var(--palette-slate-50)",
                    borderColor: !isOnlineView ? "var(--action-primary)" : "var(--border-strong)",
                  }}
                >
                  <div
                    className="flex items-center gap-2 text-[13px] font-bold"
                    style={{ color: !isOnlineView ? "var(--text-brand)" : "var(--text-secondary)" }}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full border-2"
                      style={{
                        borderColor: !isOnlineView ? "var(--action-primary)" : "var(--text-secondary)",
                        backgroundColor: !isOnlineView ? "var(--action-primary)" : "transparent",
                      }}
                    />
                    Walk-In Cash Coins at Kiosk (2-Minute Window)
                  </div>
                  <p
                    className="mt-1.5 text-xs leading-relaxed"
                    style={{ color: !isOnlineView ? "var(--text-primary)" : "var(--text-secondary)" }}
                  >
                    Enter your 6-char Job PIN at the Kiosk within 2:00 (resets to 2:00 on every coin
                    inserted). No cover sheet wasted.
                  </p>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPaymentMethod("cashless");
                    setError(null);
                  }}
                  className="tab-pill-transition focus-ring rounded-[14px] border p-4 text-left"
                  style={{
                    backgroundColor:
                      isOnlineView ? "var(--bg-highlight)" : "var(--palette-slate-50)",
                    borderColor: isOnlineView ? "var(--action-primary)" : "var(--border-strong)",
                  }}
                >
                  <div
                    className="flex items-center gap-2 text-[13px] font-bold"
                    style={{ color: isOnlineView ? "var(--text-brand)" : "var(--text-primary)" }}
                  >
                    <span
                      aria-hidden="true"
                      className="h-2.5 w-2.5 rounded-full border-2"
                      style={{
                        borderColor: isOnlineView ? "var(--action-primary)" : "var(--text-secondary)",
                        backgroundColor: isOnlineView ? "var(--action-primary)" : "transparent",
                      }}
                    />
                    {isOnlineView
                      ? "Pay via Online E-Wallet (Selected)"
                      : "Pay via Online (E-Wallet 1 / 2 / 3)"}
                  </div>
                  <p
                    className="mt-1.5 text-xs leading-relaxed"
                    style={{ color: isOnlineView ? "var(--text-primary)" : "var(--text-secondary)" }}
                  >
                    Pay remotely via sandbox e-wallet — redirects straight to My Jobs &amp; adds a
                    free cover sheet.
                  </p>
                </button>
              </div>

              {/* Mobile Compact Tap-to-Switch Banner (MOB-03A Frame 465 / MOB-03B Frame 563) */}
              <button
                type="button"
                onClick={() => {
                  setPaymentMethod(isOnlineView ? "coins" : "cashless");
                  setError(null);
                }}
                className="tactile-press focus-ring w-full rounded-[14px] border p-3.5 text-left sm:hidden"
                style={{
                  backgroundColor: "var(--bg-highlight)",
                  borderColor: "var(--action-primary)",
                }}
              >
                <div className="text-[13px] font-bold" style={{ color: "var(--text-brand)" }}>
                  {isOnlineView
                    ? "● Pay via Online E-Wallet (Selected)"
                    : `● Walk-In Coins (2-Min Window) • ${formatPhp(totalPrice)} Due`}
                </div>
                <div className="mt-0.5 text-xs" style={{ color: "var(--text-primary)" }}>
                  {isOnlineView
                    ? "Or tap to switch to Walk-In Cash Coins (2-Min Window)"
                    : "Or tap to switch to Pay via Online (E-Wallet 1 / 2 / 3)"}
                </div>
              </button>
            </>
          ) : (
            /* Guest / Offline Single Full-Width Walk-In Coin Card (PC-G3 Frame 387 / MOB-G3 Frame 465) */
            <div
              className="rounded-[14px] border p-4"
              style={{
                backgroundColor: "var(--bg-highlight)",
                borderColor: "var(--action-primary)",
              }}
            >
              <div className="text-[13px] font-bold" style={{ color: "var(--text-brand)" }}>
                ● Walk-In Cash Coins at Kiosk (2-Minute Window)
                {isOfflineCoinOnly ? " • Offline Mode" : ""}
              </div>
              <p className="mt-1 text-xs leading-relaxed" style={{ color: "var(--text-primary)" }}>
                {isGuest
                  ? "Walk-In Guest Mode — enter your 6-char PIN & insert PHP coins at the kiosk within 2:00. No cover sheet wasted."
                  : "Enter your 6-char Job PIN at the Kiosk within 2:00 (resets to 2:00 on every coin inserted). No cover sheet wasted."}
              </p>
            </div>
          )}
        </div>

        {/* ================================================================
            VIEW A: WALK-IN CASH COINS TWO-CODE TICKET (PC-03A / PC-G3 / MOB-03A)
           ================================================================ */}
        {!isOnlineView ? (
          <div className="mt-3.5 space-y-3">
            {stagingCoinJob && !stagedJob ? (
              <div
                className="rounded-[14px] border p-8 text-center text-sm font-semibold"
                style={{
                  backgroundColor: "var(--palette-slate-50)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-secondary)",
                }}
              >
                Generating your Two-Code Print Ticket...
              </div>
            ) : (
              stagedJob && (
                <>
                  {/* Desktop Side-by-Side Two-Code Cards (PC-03A Frame 389) */}
                  <div className="hidden grid-cols-2 gap-4 sm:grid">
                    <div
                      className="rounded-[16px] border p-5"
                      style={{
                        backgroundColor: "var(--bg-elevated)",
                        borderColor: "var(--border-strong)",
                      }}
                    >
                      <div
                        className="text-[11px] font-bold tracking-wider uppercase"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Public Queue ID (Safe on Live Queue &amp; Chute)
                      </div>
                      <div
                        className="font-mono-tabular mt-1.5 text-[34px] leading-none font-bold tracking-tight xl:text-[40px]"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {stagedJob.queue_id}
                      </div>
                      <p
                        className="mt-2.5 text-xs leading-relaxed"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Match this public ID on the Live Queue &amp; physical pick-up chute.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => copyPin(stagedJob.job_pin)}
                      className="tactile-press focus-ring rounded-[16px] border p-5 text-left"
                      style={{
                        backgroundColor: "var(--bg-highlight)",
                        borderColor: "var(--border-sky)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-[11px] font-bold tracking-wider uppercase"
                          style={{ color: "var(--text-brand)" }}
                        >
                          Secret 6-Char Job PIN (Kiosk Keypad Only)
                        </span>
                        <span
                          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-bold"
                          style={{
                            backgroundColor: "var(--bg-surface)",
                            color: "var(--action-primary)",
                          }}
                        >
                          <span className="icon-swap h-3.5 w-3.5" aria-hidden="true">
                            <Copy
                              size={13}
                              weight="bold"
                              className="icon-swap-layer absolute"
                              data-active={!copied}
                            />
                            <Check
                              size={13}
                              weight="bold"
                              className="icon-swap-layer absolute"
                              data-active={copied}
                            />
                          </span>
                          {copied ? "Copied" : "Copy"}
                        </span>
                      </div>
                      <div
                        className="font-mono-tabular mt-1.5 text-[34px] leading-none font-bold tracking-[0.14em] xl:text-[40px]"
                        style={{ color: "var(--text-primary)" }}
                      >
                        {stagedJob.job_pin}
                      </div>
                      <p
                        className="mt-2.5 text-xs leading-relaxed"
                        style={{ color: "var(--text-secondary)" }}
                      >
                        Tap to Copy • Walk-in Guests: Screenshot now (no saved Guest history!)
                      </p>
                    </button>
                  </div>

                  {/* Mobile Unified Stacked Ticket Card (MOB-03A Frame 466) */}
                  <button
                    type="button"
                    onClick={() => copyPin(stagedJob.job_pin)}
                    className="tactile-press focus-ring w-full rounded-[18px] border p-5 text-center sm:hidden"
                    style={{
                      backgroundColor: "var(--bg-highlight)",
                      borderColor: "var(--border-sky)",
                      boxShadow: "var(--shadow-elevated)",
                    }}
                  >
                    <div
                      className="text-[11px] font-bold tracking-wider uppercase"
                      style={{ color: "var(--text-secondary)" }}
                    >
                      Public Queue ID (Safe on Chute)
                    </div>
                    <div
                      className="font-mono-tabular mt-1 text-4xl font-bold tracking-tight"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {stagedJob.queue_id}
                    </div>

                    <div
                      className="my-4 h-px w-full"
                      style={{ backgroundColor: "var(--palette-blue-100)" }}
                    />

                    <div
                      className="text-[11px] font-bold tracking-wider uppercase"
                      style={{ color: "var(--text-brand)" }}
                    >
                      Secret 6-Char Job PIN (Kiosk Keypad)
                    </div>
                    <div
                      className="font-mono-tabular mt-1 text-[40px] leading-tight font-bold tracking-[0.14em]"
                      style={{ color: "var(--text-primary)" }}
                    >
                      {stagedJob.job_pin}
                    </div>
                    <div
                      className="mt-2 inline-flex items-center justify-center gap-1.5 text-xs font-semibold"
                      style={{ color: copied ? "var(--action-primary)" : "var(--text-secondary)" }}
                    >
                      <span className="icon-swap h-3.5 w-3.5" aria-hidden="true">
                        <Copy
                          size={13}
                          className="icon-swap-layer absolute"
                          data-active={!copied}
                        />
                        <Check
                          size={13}
                          weight="bold"
                          className="icon-swap-layer absolute"
                          data-active={copied}
                        />
                      </span>
                      {copied
                        ? "Copied Job PIN to clipboard!"
                        : "Tap to Copy • Walk-in Guests: Screenshot now!"}
                    </div>
                  </button>
                </>
              )
            )}

            {/* Amber 2-Minute Timer & Cancellation Policy Box (PC-03A Frame 392) */}
            <div
              className="rounded-[14px] border p-4"
              style={{
                backgroundColor: "var(--status-warn-bg)",
                borderColor: "var(--status-warn-border)",
              }}
            >
              <div
                className="flex items-center gap-1.5 text-[13px] font-bold"
                style={{ color: "var(--status-warn-text)" }}
              >
                <Clock size={16} weight="bold" aria-hidden="true" />
                <span>When Your 2-Minute Timer Starts &amp; When You Can Cancel</span>
              </div>
              <p
                className="body-pretty mt-1 text-xs leading-relaxed"
                style={{ color: "var(--text-primary)" }}
              >
                {isGuest
                  ? 'Clicking "Track via 6-Char PIN (Starts 2-Min Timer)" begins your 02:00 walk-in coin countdown. Screenshot your PIN now — Guest Mode saves zero history.'
                  : 'Clicking "Go to My Jobs (Starts 2-Min Timer)" begins your 02:00 walk-in coin countdown and opens your live status card. You can cancel anytime while Staged or Queued — cancellation locks once Printing starts.'}
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs font-semibold"
                style={{ color: "var(--status-error-text)" }}
              >
                {error}
              </p>
            )}

            {/* Footer Actions (PC-03A Frame 393 & MOB-03A) */}
            <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                disabled={busy}
                onClick={handleCancelNow}
                className="tactile-press focus-ring inline-flex h-12 items-center justify-center gap-1.5 rounded-[10px] border px-4 text-[13px] font-bold"
                style={{
                  backgroundColor: "var(--status-error-bg)",
                  borderColor: "var(--status-error-border)",
                  color: "var(--status-error-text)",
                }}
              >
                <XCircle size={16} weight="bold" aria-hidden="true" />
                Cancel Job Now
              </button>

              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => navigate("/live-queue")}
                  className="tactile-press focus-ring hidden h-12 items-center justify-center rounded-[10px] border px-4 text-[13px] font-semibold sm:inline-flex"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                >
                  View Live Queue
                </button>

                <button
                  type="button"
                  disabled={busy || !stagedJob}
                  onClick={handleStartAndGo}
                  className="tactile-press focus-ring flex h-[52px] items-center justify-center gap-2 rounded-[10px] px-5 text-sm font-bold text-white disabled:opacity-50 sm:h-12"
                  style={{
                    backgroundColor: "var(--action-primary)",
                    boxShadow: "var(--shadow-soft-button)",
                  }}
                >
                  <span>
                    {busy
                      ? "Starting Timer..."
                      : isGuest
                        ? "Track via 6-Char PIN (Starts 2-Min Timer)"
                        : "Go to My Jobs (Starts 2-Min Timer)"}
                  </span>
                  <ArrowRight size={17} weight="bold" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          /* ================================================================
             VIEW B: ONLINE E-WALLET PRE-PAYMENT (PC-03B / MOB-03B)
             ================================================================ */
          <div className="mt-3.5 space-y-3">
            {/* Recessed Provider Picker Box (PC-03B Frame 607 / MOB-03B Frame 564) */}
            <div
              className="rounded-[16px] border p-4"
              style={{
                backgroundColor: "var(--palette-slate-50)",
                borderColor: "var(--border-strong)",
              }}
            >
              <div className="text-[13px] font-bold" style={{ color: "var(--text-primary)" }}>
                Choose Online E-Wallet Provider (Sandbox)
              </div>

              <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                {EWALLETS.map((w) => {
                  const active = provider === w.name;
                  return (
                    <button
                      key={w.name}
                      type="button"
                      onClick={() => setProvider(w.name)}
                      className="tab-pill-transition focus-ring flex min-h-[52px] items-center justify-between rounded-[12px] border px-4 py-3 text-left sm:flex-col sm:items-start sm:justify-center"
                      style={{
                        backgroundColor: active ? "var(--bg-surface)" : "var(--bg-surface)",
                        borderColor: active ? "var(--action-primary)" : "var(--border-strong)",
                        boxShadow: active ? "var(--shadow-pill)" : "none",
                      }}
                    >
                      <div
                        className="flex items-center gap-2 text-sm font-bold"
                        style={{ color: active ? "var(--action-primary)" : "var(--text-primary)" }}
                      >
                        <span
                          aria-hidden="true"
                          className="h-2.5 w-2.5 rounded-full border-2"
                          style={{
                            borderColor: active ? "var(--action-primary)" : "var(--text-secondary)",
                            backgroundColor: active ? "var(--action-primary)" : "transparent",
                          }}
                        />
                        {w.name}
                      </div>
                      <span
                        className="text-xs"
                        style={{ color: active ? "var(--text-brand)" : "var(--text-secondary)" }}
                      >
                        <span className="sm:hidden">{active ? "Selected" : w.shortSub}</span>
                        <span className="hidden sm:inline">
                          {active ? `${w.subtitle} (Selected)` : w.subtitle}
                        </span>
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* File & Cover Sheet Summary Strip (PC-03B Frame 612) */}
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border px-4 py-3 text-xs"
              style={{
                backgroundColor: "var(--bg-elevated)",
                borderColor: "var(--border-strong)",
              }}
            >
              <span className="font-semibold" style={{ color: "var(--text-primary)" }}>
                {filename} • {bwCount} B&amp;W + {colorCount} Color × {copies} Cop
                {copies === 1 ? "y" : "ies"} (+1 Free Cover Sheet)
              </span>
              <span className="font-medium" style={{ color: "var(--text-secondary)" }}>
                PDF Staged in Browser (Unpaid)
              </span>
            </div>

            {/* Post-Payment Info Callout (PC-03B Frame 613) */}
            <div
              className="rounded-[14px] border p-4"
              style={{
                backgroundColor: "var(--bg-highlight)",
                borderColor: "var(--palette-blue-100)",
              }}
            >
              <div
                className="flex items-center gap-1.5 text-[13px] font-bold"
                style={{ color: "var(--text-brand)" }}
              >
                <Info size={16} weight="fill" aria-hidden="true" />
                <span>What Happens After You Pay Online</span>
              </div>
              <p
                className="body-pretty mt-1 text-xs leading-relaxed"
                style={{ color: "var(--text-brand)" }}
              >
                Your PDF is not uploaded until payment succeeds. Once {provider} confirms payment,
                Printonomi uploads your PDF, assigns your Queue ID + Job PIN, and automatically
                redirects you straight to My Jobs!
              </p>
            </div>

            {error && (
              <p
                role="alert"
                className="text-xs font-semibold"
                style={{ color: "var(--status-error-text)" }}
              >
                {error}
              </p>
            )}

            {/* Footer Buttons (PC-03B Frame 614) */}
            <div className="flex flex-col-reverse gap-2.5 pt-1 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                disabled={busy}
                onClick={() => navigate("/studio")}
                className="tactile-press focus-ring inline-flex h-12 items-center justify-center gap-1.5 rounded-[10px] border px-4 text-[13px] font-semibold"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  borderColor: "var(--border-strong)",
                  color: "var(--text-primary)",
                }}
              >
                <ArrowLeft size={16} weight="bold" aria-hidden="true" />
                Back to Print Studio
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={handleConfirmEWallet}
                className="tactile-press focus-ring flex h-[52px] items-center justify-center gap-2 rounded-[10px] px-6 text-sm font-bold text-white disabled:opacity-50 sm:h-[50px]"
                style={{
                  backgroundColor: "var(--action-primary)",
                  boxShadow: "var(--shadow-soft-button)",
                }}
              >
                <span>
                  {busy
                    ? "Verifying Payment..."
                    : `Proceed to ${provider} Payment • ${formatPhp(totalPrice)}`}
                </span>
                <ArrowRight size={17} weight="bold" aria-hidden="true" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
