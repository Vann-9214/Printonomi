import { Warning, WifiSlash } from "@phosphor-icons/react";
import type { MachineStatus } from "@shared/contracts/types";

interface StatusPillProps {
  status: MachineStatus;
  compact?: boolean;
  /** Optional FigCraft contextual suffix, e.g. "2 in Queue", "Public Board", "Operator Mode" */
  contextLabel?: string;
  /** Compact mobile label override, e.g. "Online", "Wait ~2m", "Operator" */
  mobileLabel?: string;
}

export function StatusPill({
  status,
  compact = false,
  contextLabel,
  mobileLabel,
}: StatusPillProps) {
  if (status === "online_ready") {
    const desktopText = contextLabel
      ? `Online & Ready • ${contextLabel}`
      : "Online & Ready";
    const shortText = mobileLabel || "Online";

    return (
      <span
        className="inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-semibold whitespace-nowrap"
        style={{
          backgroundColor: "var(--status-ready-bg)",
          borderColor: "var(--status-ready-border)",
          color: "var(--status-ready-text)",
        }}
      >
        <span
          aria-hidden="true"
          className="live-dot h-2 w-2 shrink-0 rounded-full"
          style={{ backgroundColor: "var(--status-ready-dot)" }}
        />
        {compact ? (
          <>
            <span className="sm:hidden">{shortText}</span>
            <span className="hidden sm:inline">{desktopText}</span>
          </>
        ) : (
          <span>{desktopText}</span>
        )}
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
        <WifiSlash
          size={14}
          weight="bold"
          aria-hidden="true"
          style={{ color: "var(--status-warn-dot)" }}
        />
        {compact ? (
          <>
            <span className="sm:hidden">Coin-Only</span>
            <span className="hidden sm:inline">Local Coin-Only Mode</span>
          </>
        ) : (
          <span>Local Coin-Only Mode</span>
        )}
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
      <Warning
        size={14}
        weight="fill"
        aria-hidden="true"
        style={{ color: "var(--status-error-dot)" }}
      />
      {compact ? (
        <>
          <span className="sm:hidden">{label}</span>
          <span className="hidden sm:inline">Queue Paused • {label}</span>
        </>
      ) : (
        <span>Queue Paused • {label}</span>
      )}
    </span>
  );
}
