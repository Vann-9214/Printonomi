import { useCallback, useEffect, useState } from "react";
import { Coins, Key, Printer, QrCode, XCircle } from "@phosphor-icons/react";
import type {
  ActiveCoinSession,
  HealthStatus,
  PublicQueueSnapshot,
  SystemSettings,
} from "@shared/contracts/types";
import { kioskApi, type KioskError } from "./lib/kioskApi";
import { StatusBanner, WifiQrModal } from "./components/StatusBanner";
import { QueueAndPickupBoards } from "./components/QueueAndPickupBoards";
import { AlphaNumPinPad } from "./components/AlphaNumPinPad";
import { CoinPaymentView } from "./components/CoinPaymentView";
import { DevSimulatorBar, MaintenanceAlertBanner } from "./components/MaintenanceAndSimBar";

type KioskView = "idle" | "pin_pay" | "pin_manage" | "pin_excess_target" | "coin_session" | "manage_job";

const DEFAULT_CONFIG: SystemSettings = {
  bw_price_per_page: 2.0,
  color_price_per_page: 5.0,
  supports_color: true,
  max_upload_mb: 25,
  pickup_timeout_minutes: 30,
  local_wifi_ssid: "Printonomi-Kiosk",
  updated_at: "",
};

const DEFAULT_QUEUE: PublicQueueSnapshot = {
  machine_status: "online_ready",
  status_message: null,
  summary: { active_jobs_count: 0, ready_pickup_count: 0, estimated_wait_minutes: 0 },
  now_printing: null,
  queued: [],
  ready_for_pickup: [],
};

export function App() {
  const [config, setConfig] = useState<SystemSettings>(DEFAULT_CONFIG);
  const [queue, setQueue] = useState<PublicQueueSnapshot>(DEFAULT_QUEUE);
  const [health, setHealth] = useState<HealthStatus | null>(null);
  const [view, setView] = useState<KioskView>("idle");
  const [showQr, setShowQr] = useState(false);

  const [pinError, setPinError] = useState<string | null>(null);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [submittingPin, setSubmittingPin] = useState(false);

  const [coinSession, setCoinSession] = useState<ActiveCoinSession | null>(null);
  const [managedJob, setManagedJob] = useState<{
    pin: string;
    queue_id: string;
    status: string;
    total_price: number;
    expected_sheets: number;
    dispensed_sheets: number;
  } | null>(null);

  const syncAll = useCallback(async () => {
    try {
      const [cfg, q, h] = await Promise.all([
        kioskApi.getConfig(),
        kioskApi.getPublicQueue(),
        kioskApi.getHealth(),
      ]);
      setConfig(cfg);
      setQueue(q);
      setHealth(h);
      setLockoutSeconds(h.pin_lockout_seconds);
      if (h.active_coin_session) {
        setCoinSession(h.active_coin_session);
        setView((curr) => (curr === "pin_excess_target" ? curr : "coin_session"));
      } else {
        setCoinSession(null);
        setView((curr) => (curr === "coin_session" ? "idle" : curr));
      }
    } catch {
      // keep existing state during backend restarts
    }
  }, []);

  useEffect(() => {
    // Kiosk touchscreen lockdown: block right-click context menu
    const preventContext = (e: MouseEvent) => e.preventDefault();
    window.addEventListener("contextmenu", preventContext);
    void syncAll();

    const unsub = kioskApi.subscribeLive((msg) => {
      if (msg.event === "config_updated") {
        setConfig(msg.payload as unknown as SystemSettings);
      } else if (msg.event === "queue_updated") {
        setQueue(msg.payload as unknown as PublicQueueSnapshot);
      } else if (msg.event === "coin_pulse" || msg.event === "machine_status_changed") {
        void syncAll();
      } else if (msg.event === "state_snapshot") {
        const snap = msg.payload as {
          config?: SystemSettings;
          queue?: PublicQueueSnapshot;
          health?: HealthStatus;
        };
        if (snap.config) setConfig(snap.config);
        if (snap.queue) setQueue(snap.queue);
        if (snap.health) setHealth(snap.health);
      }
    });

    return () => {
      window.removeEventListener("contextmenu", preventContext);
      unsub();
    };
  }, [syncAll]);

  const handlePinSubmit = async (enteredPin: string) => {
    setPinError(null);
    setSubmittingPin(true);
    try {
      if (view === "pin_excess_target") {
        const res = await kioskApi.coinSessionAction("apply-excess-credit", enteredPin);
        if (res.session) {
          setCoinSession(res.session);
          setView("coin_session");
        } else {
          setCoinSession(null);
          setView("idle");
        }
        await syncAll();
        return;
      }

      const mode = view === "pin_manage" ? "manage" : "pay";
      const res = await kioskApi.verifyPin(enteredPin, mode);
      if (mode === "pay" && res.session) {
        setCoinSession(res.session);
        setView("coin_session");
      } else if (mode === "manage" && res.job) {
        setManagedJob({ pin: enteredPin, ...res.job });
        setView("manage_job");
      }
    } catch (err) {
      const kErr = err as KioskError;
      setPinError(kErr.message || "PIN verification failed.");
      if (kErr.lockoutSeconds) {
        setLockoutSeconds(kErr.lockoutSeconds);
      }
    } finally {
      setSubmittingPin(false);
    }
  };

  return (
    <div className="flex h-dvh w-screen flex-col overflow-hidden select-none">
      <StatusBanner
        status={queue.machine_status}
        config={config}
        onOpenQr={() => setShowQr(true)}
      />

      <MaintenanceAlertBanner status={queue.machine_status} message={queue.status_message} />

      <main className="min-h-0 flex-1 overflow-hidden p-4 sm:p-5">
        {view === "idle" && (
          <div className="grid h-full min-h-0 grid-cols-12 gap-5">
            {/* Left 62%: Public Sanitized Queue & Pick-Up */}
            <div className="col-span-7 min-h-0 lg:col-span-8">
              <QueueAndPickupBoards queue={queue} />
            </div>

            {/* Right 38%: Walk-In 3-Step Guide + Oversized PIN Entry CTAs */}
            <div className="surface-card col-span-5 flex min-h-0 flex-col justify-between p-5 lg:col-span-4">
              <div>
                <h2 className="text-xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
                  Walk-In Coin Printing
                </h2>
                <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                  No account login on this shared touchscreen. Private PIN entry only.
                </p>

                <ol className="mt-4 space-y-2.5 text-sm">
                  <li className="surface-well flex items-center gap-3 px-3.5 py-2.5">
                    <span
                      className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: "var(--action-primary)" }}
                    >
                      1
                    </span>
                    <span>
                      Join <strong>{config.local_wifi_ssid}</strong> Wi-Fi &amp; upload your PDF
                    </span>
                  </li>
                  <li className="surface-well flex items-center gap-3 px-3.5 py-2.5">
                    <span
                      className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: "var(--action-primary)" }}
                    >
                      2
                    </span>
                    <span>Tap below &amp; enter your 6-char Job PIN</span>
                  </li>
                  <li className="surface-well flex items-center gap-3 px-3.5 py-2.5">
                    <span
                      className="font-mono-tabular flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold text-white"
                      style={{ backgroundColor: "var(--action-primary)" }}
                    >
                      3
                    </span>
                    <span>Insert ₱1 / ₱5 / ₱10 / ₱20 coins &amp; claim at chute</span>
                  </li>
                </ol>
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => {
                    setPinError(null);
                    setView("pin_pay");
                  }}
                  className="tactile-press flex min-h-[68px] w-full items-center justify-center gap-2.5 rounded-[16px] px-5 text-lg font-bold text-white"
                  style={{
                    backgroundColor: "var(--action-primary)",
                    boxShadow: "var(--shadow-soft-button)",
                  }}
                >
                  <Coins size={24} weight="bold" />
                  Pay Staged Job (Enter PIN)
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setPinError(null);
                    setView("pin_manage");
                  }}
                  className="tactile-press flex min-h-[60px] w-full items-center justify-center gap-2 rounded-[14px] border bg-white px-5 text-base font-bold"
                  style={{
                    borderColor: "var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                >
                  <Key size={20} weight="bold" />
                  Manage / Cancel Job via PIN
                </button>

                <button
                  type="button"
                  onClick={() => setShowQr(true)}
                  className="tactile-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[12px] text-xs font-bold"
                  style={{
                    backgroundColor: "var(--bg-highlight)",
                    color: "var(--text-brand)",
                  }}
                >
                  <QrCode size={16} weight="bold" />
                  Need the Wi-Fi QR Code? Tap here
                </button>
              </div>
            </div>
          </div>
        )}

        {(view === "pin_pay" || view === "pin_manage" || view === "pin_excess_target") && (
          <AlphaNumPinPad
            title={
              view === "pin_excess_target"
                ? "Apply Excess Credit — Target Job PIN"
                : view === "pin_manage"
                  ? "Manage or Cancel Job"
                  : "Pay Staged Job — Enter PIN"
            }
            subtitle={
              view === "pin_excess_target"
                ? "Enter the 6-character PIN of another unpaid staged job."
                : "Enter your private 6-character alphanumeric Job PIN."
            }
            lockoutSeconds={lockoutSeconds}
            error={pinError}
            submitting={submittingPin}
            onCancel={() => {
              setPinError(null);
              setView(view === "pin_excess_target" && coinSession ? "coin_session" : "idle");
            }}
            onSubmit={handlePinSubmit}
          />
        )}

        {view === "coin_session" && coinSession && (
          <CoinPaymentView
            session={coinSession}
            onCancel={async () => {
              await kioskApi.coinSessionAction("cancel");
              setCoinSession(null);
              setView("idle");
              await syncAll();
            }}
            onLogRefund={async () => {
              await kioskApi.coinSessionAction("log-excess-refund");
              setCoinSession(null);
              setView("idle");
              await syncAll();
            }}
            onApplyToAnotherPin={() => {
              setPinError(null);
              setView("pin_excess_target");
            }}
          />
        )}

        {view === "manage_job" && managedJob && (
          <div className="surface-card animate-enter mx-auto flex h-full max-w-2xl flex-col justify-between p-7">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-brand)" }}>
                <Printer size={16} weight="bold" /> Verified Job Status
              </span>
              <h2 className="font-mono-tabular mt-2 text-4xl font-bold">{managedJob.queue_id}</h2>
              <div className="mt-4 grid grid-cols-3 gap-3">
                <div className="surface-well p-4">
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>Status</div>
                  <div className="mt-1 text-base font-bold capitalize">{managedJob.status.replaceAll("_", " ")}</div>
                </div>
                <div className="surface-well p-4">
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>Amount</div>
                  <div className="font-mono-tabular mt-1 text-base font-bold">₱{managedJob.total_price.toFixed(2)}</div>
                </div>
                <div className="surface-well p-4">
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>Sheets</div>
                  <div className="font-mono-tabular mt-1 text-base font-bold">
                    {managedJob.dispensed_sheets} / {managedJob.expected_sheets}
                  </div>
                </div>
              </div>
              {pinError && (
                <p className="mt-4 text-sm font-bold" style={{ color: "var(--status-error-text)" }}>
                  {pinError}
                </p>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                onClick={() => {
                  setManagedJob(null);
                  setPinError(null);
                  setView("idle");
                }}
                className="tactile-press min-h-[60px] rounded-[14px] border bg-white text-base font-bold"
                style={{ borderColor: "var(--border-strong)" }}
              >
                Back to Queue
              </button>
              <button
                type="button"
                disabled={managedJob.status !== "unpaid_staged" && managedJob.status !== "queued"}
                onClick={async () => {
                  try {
                    await kioskApi.cancelJobByPin(managedJob.pin);
                    setManagedJob(null);
                    setView("idle");
                    await syncAll();
                  } catch (err) {
                    setPinError(err instanceof Error ? err.message : "Cancel locked.");
                  }
                }}
                className="tactile-press flex min-h-[60px] items-center justify-center gap-2 rounded-[14px] border text-base font-bold disabled:opacity-40"
                style={{
                  backgroundColor: "var(--status-error-bg)",
                  borderColor: "var(--status-error-border)",
                  color: "var(--status-error-text)",
                }}
              >
                <XCircle size={20} weight="bold" />
                Cancel Job
              </button>
            </div>
          </div>
        )}
      </main>

      <DevSimulatorBar
        env={health?.env ?? "development"}
        hasActiveCoinSession={Boolean(coinSession && coinSession.status === "unpaid_staged")}
        onSimulate={async (payload) => {
          await kioskApi.simulate(payload);
          await syncAll();
        }}
      />

      {showQr && <WifiQrModal ssid={config.local_wifi_ssid} onClose={() => setShowQr(false)} />}
    </div>
  );
}

export default App;
