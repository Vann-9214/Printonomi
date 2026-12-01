import { CheckCircle, Warning, WifiSlash } from "@phosphor-icons/react";
import type { MachineStatus } from "@shared/contracts/types";

interface StatusPillProps {
  status: MachineStatus;
  compact?: boolean;
}

export function StatusPill({ status, compact = false }: StatusPillProps) {
  if (status === "online_ready") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap"
        style={{
          backgroundColor: "var(--status-ready-bg)",
          borderColor: "var(--status-ready-border)",
          color: "var(--status-ready-text)",
        }}
      >
        <CheckCircle size={14} weight="fill" style={{ color: "var(--status-ready-dot)" }} />
        {compact ? "Ready" : "Online & Ready"}
      </span>
    );
  }

  if (status === "offline_coin_only") {
    return (
      <span
        className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap"
        style={{
          backgroundColor: "var(--status-warn-bg)",
          borderColor: "var(--status-warn-border)",
          color: "var(--status-warn-text)",
        }}
      >
        <WifiSlash size={14} weight="bold" style={{ color: "var(--status-warn-dot)" }} />
        {compact ? "Coin-Only" : "Local Coin-Only"}
      </span>
    );
  }

  const label =
    status === "paused_out_of_paper"
      ? "Out of Paper"
      : status === "paused_paper_jam"
        ? "Paper Jam"
        : "Printer Offline";

  return (
    <span
      className="inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap"
      style={{
        backgroundColor: "var(--status-error-bg)",
        borderColor: "var(--status-error-border)",
        color: "var(--status-error-text)",
      }}
    >
      <Warning size={14} weight="fill" style={{ color: "var(--status-error-dot)" }} />
      {compact ? label : `Queue Paused • ${label}`}
    </span>
  );
}
