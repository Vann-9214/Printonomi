import { useEffect, useState } from "react";
import { CheckCircle, Clock, Coins, Key, Receipt, WarningCircle, XCircle } from "@phosphor-icons/react";
import type { ActiveCoinSession } from "@shared/contracts/types";

interface CoinPaymentViewProps {
  session: ActiveCoinSession;
  onCancel: () => void;
  onLogRefund: () => void;
  onApplyToAnotherPin: () => void;
}

export function CoinPaymentView({
  session,
  onCancel,
  onLogRefund,
  onApplyToAnotherPin,
}: CoinPaymentViewProps) {
  const [secondsLeft, setSecondsLeft] = useState(session.seconds_left);

  useEffect(() => {
    setSecondsLeft(session.seconds_left);
  }, [session.seconds_left, session.coins_inserted]);

  useEffect(() => {
    if (session.excess_credit > 0 || secondsLeft <= 0) return;
    const id = window.setInterval(() => setSecondsLeft((s) => Math.max(0, s - 1)), 1000);
    return () => window.clearInterval(id);
  }, [session.excess_credit, secondsLeft]);

  const mins = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const secs = String(secondsLeft % 60).padStart(2, "0");
  const pct =
    session.total_price > 0
      ? Math.min(100, Math.round((session.coins_inserted / session.total_price) * 100))
      : 0;

  // POS-05: Excess Coin Credit Resolution
  if (session.excess_credit > 0 && session.status !== "unpaid_staged") {
    return (
      <div className="surface-card animate-enter flex h-full flex-col justify-between p-7">
        <div className="text-center">
          <CheckCircle size={56} weight="fill" className="mx-auto" style={{ color: "var(--status-ready-dot)" }} />
          <h2 className="mt-2 text-3xl font-bold" style={{ color: "var(--text-primary)" }}>
            {session.queue_id} Paid &amp; Added to Queue!
          </h2>
          <p className="mt-1 text-base" style={{ color: "var(--text-secondary)" }}>
            Your print job has entered the active FIFO queue. You have leftover coin credit:
          </p>

          <div
            className="mx-auto mt-5 max-w-md rounded-[20px] border p-5"
            style={{
              backgroundColor: "var(--status-warn-bg)",
              borderColor: "var(--status-warn-border)",
            }}
          >
            <div className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--status-warn-text)" }}>
              Excess Coin Credit
            </div>
            <div className="font-mono-tabular mt-1 text-5xl font-bold" style={{ color: "var(--status-warn-text)" }}>
              ₱{session.excess_credit.toFixed(2)}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <button
            type="button"
            onClick={onApplyToAnotherPin}
            className="tactile-press flex min-h-[76px] items-center justify-center gap-3 rounded-[16px] px-6 text-lg font-bold text-white"
            style={{
              backgroundColor: "var(--action-primary)",
              boxShadow: "var(--shadow-soft-button)",
            }}
          >
            <Key size={24} weight="bold" />
            Apply ₱{session.excess_credit.toFixed(2)} to Another Job PIN
          </button>

          <button
            type="button"
            onClick={onLogRefund}
            className="tactile-press flex min-h-[76px] items-center justify-center gap-3 rounded-[16px] border bg-white px-6 text-lg font-bold"
            style={{
              borderColor: "var(--border-strong)",
              color: "var(--text-primary)",
            }}
          >
            <Receipt size={24} weight="bold" />
            Finish &amp; Log for Manual Refund
          </button>
        </div>
      </div>
    );
  }

  // POS-04: Active 2-Minute (02:00) Coin Payment Session
  return (
    <div className="surface-card animate-enter flex h-full flex-col justify-between p-6">
      <div>
        <div className="flex items-center justify-between gap-4">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider" style={{ color: "var(--text-brand)" }}>
              Active Coin Payment Session
            </span>
            <h2 className="font-mono-tabular text-3xl font-bold" style={{ color: "var(--text-primary)" }}>
              Queue ID {session.queue_id}
            </h2>
          </div>

          <span
            className="font-mono-tabular inline-flex items-center gap-2 rounded-full border px-5 py-2 text-xl font-bold"
            style={{
              backgroundColor: "var(--status-warn-bg)",
              borderColor: "var(--status-warn-border)",
              color: "var(--status-warn-text)",
            }}
          >
            <Clock size={22} weight="bold" />
            {mins}:{secs}
          </span>
        </div>

        {/* Pre-insertion No-Change Policy Banner */}
        <div
          className="mt-4 flex items-center gap-2.5 rounded-[14px] border px-4 py-3 text-sm font-semibold"
          style={{
            backgroundColor: "var(--status-warn-bg)",
            borderColor: "var(--status-warn-border)",
            color: "var(--status-warn-text)",
          }}
        >
          <WarningCircle size={20} weight="fill" className="shrink-0" />
          <span>
            No physical change dispensed — insert exact coins if possible. Excess credit can be applied to
            another Job PIN or logged for Operator refund. Timer resets to 02:00 on every coin.
          </span>
        </div>

        {/* Giant Tabular Counters */}
        <div className="mt-5 grid grid-cols-3 gap-4">
          <div className="surface-well p-5 text-center">
            <div className="text-xs font-bold uppercase" style={{ color: "var(--text-secondary)" }}>
              Total Due
            </div>
            <div className="font-mono-tabular mt-1 text-4xl font-bold" style={{ color: "var(--text-primary)" }}>
              ₱{session.total_price.toFixed(2)}
            </div>
          </div>

          <div
            className="rounded-[14px] border p-5 text-center"
            style={{
              backgroundColor: "var(--status-ready-bg)",
              borderColor: "var(--status-ready-border)",
            }}
          >
            <div className="text-xs font-bold uppercase" style={{ color: "var(--status-ready-text)" }}>
              Coins Inserted
            </div>
            <div className="font-mono-tabular mt-1 text-4xl font-bold" style={{ color: "var(--status-ready-text)" }}>
              ₱{session.coins_inserted.toFixed(2)}
            </div>
          </div>

          <div
            className="rounded-[14px] border p-5 text-center"
            style={{
              backgroundColor: "var(--bg-highlight)",
              borderColor: "var(--border-sky)",
            }}
          >
            <div className="text-xs font-bold uppercase" style={{ color: "var(--text-brand)" }}>
              Remaining Due
            </div>
            <div className="font-mono-tabular mt-1 text-4xl font-bold" style={{ color: "var(--text-brand)" }}>
              ₱{session.remaining_due.toFixed(2)}
            </div>
          </div>
        </div>

        {/* Progress Bar */}
        <div className="mt-5 h-4 w-full overflow-hidden rounded-full" style={{ backgroundColor: "var(--bg-elevated)" }}>
          <div
            className="h-full rounded-full"
            style={{
              width: `${pct}%`,
              backgroundColor: "var(--action-primary)",
              transition: "width 200ms ease-out",
            }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold uppercase" style={{ color: "var(--text-secondary)" }}>
            Accepted Coins:
          </span>
          {[1, 5, 10, 20].map((coin) => (
            <span
              key={coin}
              className="font-mono-tabular inline-flex items-center gap-1 rounded-full border bg-white px-3.5 py-1.5 text-sm font-bold"
              style={{ borderColor: "var(--border-sky)", color: "var(--text-brand)" }}
            >
              <Coins size={15} weight="duotone" />
              ₱{coin}
            </span>
          ))}
        </div>

        <button
          type="button"
          onClick={onCancel}
          className="tactile-press inline-flex min-h-[56px] items-center gap-2 rounded-[14px] border px-6 text-base font-bold"
          style={{
            backgroundColor: "var(--status-error-bg)",
            borderColor: "var(--status-error-border)",
            color: "var(--status-error-text)",
          }}
        >
          <XCircle size={20} weight="bold" />
          Cancel Session
        </button>
      </div>
    </div>
  );
}
