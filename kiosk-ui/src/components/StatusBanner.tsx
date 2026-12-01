import { useEffect, useState } from "react";
import {
  CheckCircle,
  Printer,
  QrCode,
  Warning,
  WifiHigh,
  WifiSlash,
  X,
} from "@phosphor-icons/react";
import type { MachineStatus, SystemSettings } from "@shared/contracts/types";

interface StatusBannerProps {
  status: MachineStatus;
  config: SystemSettings;
  onOpenQr: () => void;
}

export function StatusBanner({ status, config, onOpenQr }: StatusBannerProps) {
  const [clock, setClock] = useState(() =>
    new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
  );

  useEffect(() => {
    const id = window.setInterval(
      () => setClock(new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })),
      15000,
    );
    return () => window.clearInterval(id);
  }, []);

  const isOnline = status === "online_ready";
  const isOfflineCoin = status === "offline_coin_only";

  return (
    <header
      className="flex shrink-0 items-center justify-between border-b px-5"
      style={{
        height: "var(--kiosk-header-h)",
        backgroundColor: "var(--bg-surface)",
        borderColor: "var(--border-crisp)",
      }}
    >
      <div className="flex items-center gap-3">
        <span
          className="flex h-11 w-11 items-center justify-center rounded-[12px] text-white"
          style={{
            backgroundColor: "var(--action-primary)",
            boxShadow: "var(--shadow-soft-button)",
          }}
        >
          <Printer size={24} weight="bold" />
        </span>
        <div>
          <div className="text-lg font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Printonomi Kiosk POS
          </div>
          <div className="font-mono-tabular text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            A4 B&amp;W ₱{config.bw_price_per_page.toFixed(2)} • Color{" "}
            {config.supports_color ? `₱${config.color_price_per_page.toFixed(2)}` : "Disabled"}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-3">
        {/* Machine Status Badge */}
        <span
          className="inline-flex items-center gap-2 rounded-full border px-3.5 py-1.5 text-xs font-bold"
          style={{
            backgroundColor: isOnline
              ? "var(--status-ready-bg)"
              : isOfflineCoin
                ? "var(--status-warn-bg)"
                : "var(--status-error-bg)",
            borderColor: isOnline
              ? "var(--status-ready-border)"
              : isOfflineCoin
                ? "var(--status-warn-border)"
                : "var(--status-error-border)",
            color: isOnline
              ? "var(--status-ready-text)"
              : isOfflineCoin
                ? "var(--status-warn-text)"
                : "var(--status-error-text)",
          }}
        >
          {isOnline ? (
            <CheckCircle size={15} weight="fill" />
          ) : isOfflineCoin ? (
            <WifiSlash size={15} weight="bold" />
          ) : (
            <Warning size={15} weight="fill" />
          )}
          {isOnline
            ? "Online & Ready"
            : isOfflineCoin
              ? "Local Coin-Only Mode"
              : "Queue Paused — Attention Needed"}
        </span>

        <span
          className="font-mono-tabular hidden text-sm font-bold sm:inline"
          style={{ color: "var(--text-secondary)" }}
        >
          {clock}
        </span>

        <button
          type="button"
          onClick={onOpenQr}
          className="tactile-press inline-flex min-h-[48px] items-center gap-2 rounded-[12px] border px-4 text-sm font-bold"
          style={{
            backgroundColor: "var(--bg-highlight)",
            borderColor: "var(--border-sky)",
            color: "var(--text-brand)",
          }}
        >
          <QrCode size={19} weight="bold" />
          Connect Wi-Fi &amp; Upload QR
        </button>
      </div>
    </header>
  );
}

function LocalQrGraphic({ seed }: { seed: number }) {
  // Deterministic crisp vector QR finder-pattern badge (100% offline, zero external QR image fetch)
  const cells: Array<{ x: number; y: number }> = [];
  for (let r = 0; r < 11; r++) {
    for (let c = 0; c < 11; c++) {
      const inFinder =
        (r < 3 && c < 3) || (r < 3 && c > 7) || (r > 7 && c < 3);
      if (inFinder || ((r * 13 + c * 7 + seed) % 3 === 0)) {
        cells.push({ x: c * 10 + 10, y: r * 10 + 10 });
      }
    }
  }
  return (
    <svg viewBox="0 0 130 130" className="mx-auto h-36 w-36 rounded-[12px] bg-white p-2 border" style={{ borderColor: "var(--border-subtle)" }}>
      {cells.map((cell, i) => (
        <rect key={i} x={cell.x} y={cell.y} width="8" height="8" rx="1.5" fill="#10202e" />
      ))}
    </svg>
  );
}

export function WifiQrModal({ ssid, onClose }: { ssid: string; onClose: () => void }) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-6"
      style={{ background: "var(--bg-scrim)" }}
    >
      <div className="surface-card animate-enter w-full max-w-3xl p-6">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
              Connect to Local Kiosk Wi-Fi &amp; Upload PDF
            </h2>
            <p className="mt-0.5 text-sm" style={{ color: "var(--text-secondary)" }}>
              Works 100% offline without mobile data or campus internet.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="tactile-press flex h-12 w-12 items-center justify-center rounded-[12px] border bg-white"
            style={{ borderColor: "var(--border-subtle)" }}
          >
            <X size={22} weight="bold" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-2 gap-5">
          <div className="surface-well p-5 text-center">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
              style={{ backgroundColor: "var(--action-primary)" }}
            >
              <WifiHigh size={14} weight="bold" />
              Step 1: Join Pi Wi-Fi
            </span>
            <div className="mt-4">
              <LocalQrGraphic seed={17} />
            </div>
            <div className="font-mono-tabular mt-3 text-lg font-bold" style={{ color: "var(--text-primary)" }}>
              {ssid}
            </div>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              Open network — auto-launches sign-in portal on Android &amp; iOS.
            </p>
          </div>

          <div className="surface-well p-5 text-center">
            <span
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-bold text-white"
              style={{ backgroundColor: "var(--palette-emerald-600)" }}
            >
              <QrCode size={14} weight="bold" />
              Step 2: Open Print Studio
            </span>
            <div className="mt-4">
              <LocalQrGraphic seed={43} />
            </div>
            <div className="font-mono-tabular mt-3 text-lg font-bold" style={{ color: "var(--text-brand)" }}>
              http://192.168.4.1
            </div>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              Or visit <span className="font-mono-tabular font-semibold">http://printonomi.local</span> in your browser.
            </p>
          </div>
        </div>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="tactile-press min-h-[56px] rounded-[14px] px-8 text-base font-bold text-white"
            style={{ backgroundColor: "var(--action-primary)" }}
          >
            Done — Return to Queue
          </button>
        </div>
      </div>
    </div>
  );
}
