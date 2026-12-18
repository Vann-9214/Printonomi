import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft, Backspace, CheckCircle, Coins, Key, QrCode, WifiHigh } from "@phosphor-icons/react";
import { PIN_ALPHABET, type ActiveCoinSession } from "@shared/contracts/types";
import { useAuth } from "../context/AuthContext";
import { PublicQueueBoard } from "../components/PublicQueueBoard";
import { StatusPill } from "../components/StatusPill";
import { demoBackend } from "../lib/demoBackend";
import { formatPhp } from "../lib/pageRange";

const KEYS = PIN_ALPHABET.split("");

/**
 * Interactive Cloud Portfolio preview of the Kiosk Touchscreen POS.
 * Only exposed when VITE_DEMO_MODE=true so portfolio visitors can test the 31-key PIN pad & coin slot online!
 */
export function KioskPreviewPage() {
  const { publicQueue, config, refreshAll } = useAuth();
  const navigate = useNavigate();

  const [view, setView] = useState<"idle" | "pin" | "coins" | "qr">("idle");
  const [pin, setPin] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [session, setSession] = useState<ActiveCoinSession | null>(null);

  const handleVerifyPin = async () => {
    setPinError(null);
    try {
      const res = await demoBackend.kioskVerifyPin(pin);
      setSession(res.session);
      setPin("");
      setView("coins");
    } catch (err) {
      setPinError(err instanceof Error ? err.message : "PIN verification failed.");
    }
  };

  const handleInsertCoin = async (val: number) => {
    const updated = await demoBackend.kioskInsertCoin(val);
    await refreshAll();
    if (!updated) {
      setSession(null);
      setView("idle");
    } else {
      setSession(updated);
    }
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-4 pb-24 sm:px-8 lg:h-full lg:overflow-y-auto lg:px-12 lg:py-4">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => navigate("/studio")}
            className="tactile-press inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border bg-white px-3.5 text-xs font-bold"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <ArrowLeft size={15} weight="bold" />
            Back to Website
          </button>
          <div>
            <h1 className="text-lg font-bold">Kiosk POS Touchscreen Preview (Portfolio Demo)</h1>
            <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
              Try entering seeded walk-in Job PIN <code className="font-mono-tabular font-bold">7K3M9P</code> (₱30.00) or test Queue ID rejection!
            </p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <StatusPill status={publicQueue.machine_status} />
          <button
            type="button"
            onClick={() => setView(view === "qr" ? "idle" : "qr")}
            className="tactile-press inline-flex min-h-[40px] items-center gap-1.5 rounded-[10px] border bg-white px-3 text-xs font-bold"
            style={{ borderColor: "var(--border-sky)", color: "var(--text-brand)" }}
          >
            <QrCode size={16} weight="bold" />
            Wi-Fi QR
          </button>
        </div>
      </div>

      {view === "idle" && (
        <div className="space-y-5">
          <PublicQueueBoard queue={publicQueue} ownedQueueIds={new Set()} />
          <div className="surface-card flex flex-wrap items-center justify-between gap-4 p-5">
            <div>
              <div className="text-base font-bold">Walk-In Coin Payment Terminal</div>
              <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Zero login on the shared kiosk screen — strictly masked 6-character Job PIN entry.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setPin("");
                setPinError(null);
                setView("pin");
              }}
              className="tactile-press inline-flex min-h-[54px] items-center gap-2 rounded-[14px] px-6 text-sm font-bold text-white"
              style={{
                backgroundColor: "var(--action-primary)",
                boxShadow: "var(--shadow-soft-button)",
              }}
            >
              <Key size={19} weight="bold" />
              Pay Staged Job (Enter 6-Char PIN)
            </button>
          </div>
        </div>
      )}

      {view === "qr" && (
        <div className="surface-card mx-auto max-w-xl p-6 text-center">
          <WifiHigh size={36} weight="duotone" className="mx-auto" style={{ color: "var(--action-primary)" }} />
          <h2 className="mt-2 text-xl font-bold">Connect to {config.local_wifi_ssid}</h2>
          <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
            On the Raspberry Pi, joining this Wi-Fi hotspot triggers the captive portal automatically to{" "}
            <code className="font-mono-tabular font-bold">http://192.168.4.1</code> or{" "}
            <code className="font-mono-tabular font-bold">http://printonomi.local</code>.
          </p>
          <button
            type="button"
            onClick={() => setView("idle")}
            className="tactile-press mt-5 min-h-[46px] rounded-[10px] px-6 text-sm font-bold text-white"
            style={{ backgroundColor: "var(--action-primary)" }}
          >
            Close Modal
          </button>
        </div>
      )}

      {view === "pin" && (
        <div className="surface-card grid gap-6 p-6 lg:grid-cols-12">
          <div className="flex flex-col justify-between lg:col-span-5">
            <div>
              <h2 className="text-xl font-bold">Enter Private 6-Char Job PIN</h2>
              <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                Masked as typed. Ambiguous characters (0, O, 1, I, L) and Queue IDs are excluded.
              </p>

              <div className="mt-5 grid grid-cols-6 gap-2">
                {Array.from({ length: 6 }).map((_, idx) => (
                  <div
                    key={idx}
                    className="font-mono-tabular flex h-14 items-center justify-center rounded-[12px] border text-2xl font-bold"
                    style={{
                      backgroundColor: idx < pin.length ? "var(--bg-highlight)" : "var(--bg-well)",
                      borderColor: idx < pin.length ? "var(--action-primary)" : "var(--border-subtle)",
                    }}
                  >
                    {idx < pin.length ? "•" : "_"}
                  </div>
                ))}
              </div>

              {pinError && (
                <div
                  className="mt-4 rounded-[10px] border px-3 py-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--status-error-bg)",
                    borderColor: "var(--status-error-border)",
                    color: "var(--status-error-text)",
                  }}
                >
                  {pinError}
                </div>
              )}
            </div>

            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => setView("idle")}
                className="tactile-press min-h-[48px] flex-1 rounded-[10px] border bg-white text-sm font-bold"
                style={{ borderColor: "var(--border-subtle)" }}
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={pin.length < 6}
                onClick={handleVerifyPin}
                className="tactile-press min-h-[48px] flex-1 rounded-[10px] text-sm font-bold text-white disabled:opacity-45"
                style={{ backgroundColor: "var(--action-primary)" }}
              >
                Verify PIN
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="grid grid-cols-7 gap-2">
              {KEYS.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setPin((p) => (p.length < 6 ? p + ch : p))}
                  className="tactile-press font-mono-tabular flex h-12 items-center justify-center rounded-[10px] border bg-white text-base font-bold"
                  style={{ borderColor: "var(--border-subtle)" }}
                >
                  {ch}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setPin("")}
                className="tactile-press col-span-2 flex h-12 items-center justify-center rounded-[10px] border text-xs font-bold"
                style={{ backgroundColor: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => setPin((p) => p.slice(0, -1))}
                className="tactile-press col-span-2 flex h-12 items-center justify-center gap-1 rounded-[10px] border text-xs font-bold"
                style={{ backgroundColor: "var(--bg-elevated)", borderColor: "var(--border-subtle)" }}
              >
                <Backspace size={16} /> Back
              </button>
            </div>
          </div>
        </div>
      )}

      {view === "coins" && session && (
        <div className="surface-card mx-auto max-w-2xl p-6">
          {session.excess_credit > 0 ? (
            <div className="text-center">
              <CheckCircle size={40} weight="fill" className="mx-auto" style={{ color: "var(--status-ready-dot)" }} />
              <h2 className="mt-2 text-2xl font-bold">{session.queue_id} Paid &amp; Queued!</h2>
              <p className="mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
                Excess Coin Credit:{" "}
                <strong className="font-mono-tabular" style={{ color: "var(--status-warn-text)" }}>
                  {formatPhp(session.excess_credit)}
                </strong>
              </p>
              <button
                type="button"
                onClick={async () => {
                  await demoBackend.kioskCoinAction("log-excess-refund");
                  setSession(null);
                  setView("idle");
                }}
                className="tactile-press mt-5 min-h-[48px] rounded-[10px] px-6 text-sm font-bold text-white"
                style={{ backgroundColor: "var(--action-primary)" }}
              >
                Finish &amp; Log Excess for Operator Refund
              </button>
            </div>
          ) : (
            <div>
              <div className="flex items-center justify-between">
                <span className="font-mono-tabular text-lg font-bold" style={{ color: "var(--text-brand)" }}>
                  Coin Session • {session.queue_id}
                </span>
                <span className="font-mono-tabular rounded-full border px-3 py-1 text-xs font-bold" style={{ backgroundColor: "var(--status-warn-bg)", borderColor: "var(--status-warn-border)", color: "var(--status-warn-text)" }}>
                  02:00 Window Active
                </span>
              </div>

              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                <div className="surface-well p-3">
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>Total Due</div>
                  <div className="font-mono-tabular text-xl font-bold">{formatPhp(session.total_price)}</div>
                </div>
                <div className="surface-well p-3">
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>Inserted</div>
                  <div className="font-mono-tabular text-xl font-bold" style={{ color: "var(--palette-emerald-600)" }}>
                    {formatPhp(session.coins_inserted)}
                  </div>
                </div>
                <div className="surface-well p-3">
                  <div className="text-xs" style={{ color: "var(--text-secondary)" }}>Remaining</div>
                  <div className="font-mono-tabular text-xl font-bold" style={{ color: "var(--text-brand)" }}>
                    {formatPhp(session.remaining_due)}
                  </div>
                </div>
              </div>

              <div className="mt-5">
                <div className="mb-2 text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Simulate Philippine Coin Insertion (Resets 2-Min Timer):
                </div>
                <div className="grid grid-cols-4 gap-2">
                  {[1, 5, 10, 20].map((v) => (
                    <button
                      key={v}
                      type="button"
                      onClick={() => handleInsertCoin(v)}
                      className="tactile-press font-mono-tabular flex min-h-[50px] items-center justify-center gap-1 rounded-[12px] border bg-white text-sm font-bold"
                      style={{ borderColor: "var(--border-sky)", color: "var(--text-brand)" }}
                    >
                      <Coins size={16} weight="duotone" />
                      +₱{v}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={async () => {
                  await demoBackend.kioskCoinAction("cancel");
                  setSession(null);
                  setView("idle");
                }}
                className="tactile-press mt-5 min-h-[44px] w-full rounded-[10px] border text-xs font-bold"
                style={{
                  backgroundColor: "var(--status-error-bg)",
                  borderColor: "var(--status-error-border)",
                  color: "var(--status-error-text)",
                }}
              >
                Cancel Coin Session
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
