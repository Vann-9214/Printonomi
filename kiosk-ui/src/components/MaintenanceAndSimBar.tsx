import { ArrowClockwise, Coins, FastForward, Flask, Warning, WifiSlash } from "@phosphor-icons/react";
import type { MachineStatus } from "@shared/contracts/types";

interface MaintenanceBannerProps {
  status: MachineStatus;
  message: string | null;
}

export function MaintenanceAlertBanner({ status, message }: MaintenanceBannerProps) {
  if (status === "online_ready") return null;

  const isOffline = status === "offline_coin_only";
  return (
    <div
      className="flex shrink-0 items-center justify-between gap-3 border-b px-5 py-2.5 text-sm font-bold"
      style={{
        backgroundColor: isOffline ? "var(--status-warn-bg)" : "var(--status-error-bg)",
        borderColor: isOffline ? "var(--status-warn-border)" : "var(--status-error-border)",
        color: isOffline ? "var(--status-warn-text)" : "var(--status-error-text)",
      }}
    >
      <div className="flex items-center gap-2">
        {isOffline ? <WifiSlash size={18} weight="bold" /> : <Warning size={18} weight="fill" />}
        <span>
          {isOffline
            ? "Local Coin-Only Mode (Offline) — Online e-wallet disabled; local Wi-Fi & coins active."
            : `Queue Paused (${status.replace("paused_", "").replaceAll("_", " ")}) — ${message || "Operator assistance needed."}`}
        </span>
      </div>
    </div>
  );
}

interface DevSimulatorBarProps {
  env: string;
  hasActiveCoinSession: boolean;
  onSimulate: (payload: Record<string, unknown>) => void;
}

export function DevSimulatorBar({ env, hasActiveCoinSession, onSimulate }: DevSimulatorBarProps) {
  if (env !== "development") return null;

  return (
    <footer
      className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t px-4 py-1.5 text-xs"
      style={{
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-crisp)",
      }}
    >
      <div className="flex items-center gap-1.5 font-bold" style={{ color: "var(--text-brand)" }}>
        <Flask size={15} weight="duotone" />
        <span>Dev Hardware Simulator:</span>
      </div>

      <div className="flex flex-wrap items-center gap-1.5">
        {hasActiveCoinSession &&
          [1, 5, 10, 20].map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => onSimulate({ action: "insert_coin", coin_value: v })}
              className="tactile-press font-mono-tabular inline-flex items-center gap-1 rounded-[8px] border px-2.5 py-1 font-bold"
              style={{
                backgroundColor: "var(--bg-highlight)",
                borderColor: "var(--border-sky)",
                color: "var(--text-brand)",
              }}
            >
              <Coins size={13} /> +₱{v}
            </button>
          ))}

        <button
          type="button"
          onClick={() => onSimulate({ action: "advance_print_sheet", sheets: 2 })}
          className="tactile-press inline-flex items-center gap-1 rounded-[8px] border bg-white px-2.5 py-1 font-semibold"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          <FastForward size={13} /> Print +2 Sheets
        </button>

        <button
          type="button"
          onClick={() => onSimulate({ action: "seed_demo_queue" })}
          className="tactile-press rounded-[8px] border bg-white px-2.5 py-1 font-semibold"
          style={{ borderColor: "var(--border-subtle)" }}
        >
          Seed Queue
        </button>

        <button
          type="button"
          onClick={() =>
            onSimulate({
              action: "set_machine_status",
              machine_status: "paused_paper_jam",
              status_message: "Simulated paper jam",
            })
          }
          className="tactile-press rounded-[8px] border px-2.5 py-1 font-semibold"
          style={{
            backgroundColor: "var(--status-error-bg)",
            borderColor: "var(--status-error-border)",
            color: "var(--status-error-text)",
          }}
        >
          Sim Jam
        </button>

        <button
          type="button"
          onClick={() =>
            onSimulate({ action: "set_machine_status", machine_status: "online_ready", status_message: null })
          }
          className="tactile-press rounded-[8px] border px-2.5 py-1 font-semibold"
          style={{
            backgroundColor: "var(--status-ready-bg)",
            borderColor: "var(--status-ready-border)",
            color: "var(--status-ready-text)",
          }}
        >
          Clear Fault
        </button>

        <button
          type="button"
          onClick={() => onSimulate({ action: "reset_demo" })}
          className="tactile-press inline-flex items-center gap-1 rounded-[8px] border bg-white px-2.5 py-1 font-semibold"
          style={{ borderColor: "var(--border-subtle)", color: "var(--text-secondary)" }}
        >
          <ArrowClockwise size={13} /> Reset
        </button>
      </div>
    </footer>
  );
}
