import React, { useCallback, useEffect, useState } from "react";
import { ArrowRight, Check, FloppyDisk, ShieldWarning } from "@phosphor-icons/react";
import type { MachineStatus, OperatorOverview } from "@shared/contracts/types";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import { formatPhp } from "../lib/pageRange";

export function OperatorPage() {
  const { user, config, refreshAll } = useAuth();
  const [overview, setOverview] = useState<OperatorOverview | null>(null);
  const [bwPrice, setBwPrice] = useState(String(config.bw_price_per_page));
  const [colorPrice, setColorPrice] = useState(String(config.color_price_per_page));
  const [supportsColor, setSupportsColor] = useState(config.supports_color);
  const [maxUploadMb, setMaxUploadMb] = useState(String(config.max_upload_mb));
  const [pickupTimeout, setPickupTimeout] = useState(String(config.pickup_timeout_minutes));
  const [wifiSsid, setWifiSsid] = useState(config.local_wifi_ssid);

  const [refundPin, setRefundPin] = useState("");
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const loadOverview = useCallback(async () => {
    try {
      const data = await apiClient.getOperatorOverview();
      setOverview(data);
      setBwPrice(String(data.settings.bw_price_per_page));
      setColorPrice(String(data.settings.color_price_per_page));
      setSupportsColor(data.settings.supports_color);
      setMaxUploadMb(String(data.settings.max_upload_mb));
      setPickupTimeout(String(data.settings.pickup_timeout_minutes));
      setWifiSsid(data.settings.local_wifi_ssid);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load Operator Console.");
    }
  }, []);

  useEffect(() => {
    if (user?.role === "operator") {
      void loadOverview();
    }
  }, [user, loadOverview]);

  if (!user || user.role !== "operator") {
    return (
      <div className="mx-auto max-w-lg px-4 py-12 text-center">
        <div
          className="rounded-[20px] border p-8"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <ShieldWarning
            size={36}
            weight="duotone"
            className="mx-auto"
            aria-hidden="true"
            style={{ color: "var(--status-error-dot)" }}
          />
          <h1 className="mt-3 text-lg font-bold" style={{ color: "var(--text-primary)" }}>
            Operator Access Required
          </h1>
          <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
            Sign in with an Operator account to configure shop rates, hardware status, and refunds.
          </p>
        </div>
      </div>
    );
  }

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    setError(null);
    try {
      await apiClient.updateConfig({
        bw_price_per_page: Number(bwPrice),
        color_price_per_page: Number(colorPrice),
        supports_color: supportsColor,
        max_upload_mb: Number(maxUploadMb),
        pickup_timeout_minutes: Number(pickupTimeout),
        local_wifi_ssid: wifiSsid.trim(),
      });
      await refreshAll();
      await loadOverview();
      setNotice("Settings saved and broadcast live to Web UI & Kiosk POS.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (status: MachineStatus, msg: string | null) => {
    setError(null);
    setNotice(null);
    try {
      await apiClient.setOperatorMachineStatus(status, msg);
      await refreshAll();
      await loadOverview();
      setNotice(`Machine status updated to ${status.replaceAll("_", " ")}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Status update failed.");
    }
  };

  const handleResolveRefund = async (pinToResolve: string) => {
    setError(null);
    setNotice(null);
    try {
      const res = await apiClient.resolveRefund(pinToResolve);
      setRefundPin("");
      await loadOverview();
      setNotice(`Refunded ${formatPhp(res.refunded_amount)} for ${res.queue_id}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Refund lookup failed.");
    }
  };

  const currentStatus = overview?.machine_status ?? "online_ready";
  const cupsReady = currentStatus === "online_ready" || currentStatus === "offline_coin_only";

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-4 pb-24 sm:px-8 lg:flex lg:h-full lg:flex-col lg:px-12 lg:py-4">
      {notice && (
        <div
          role="status"
          className="animate-enter mb-4 rounded-[12px] border px-4 py-3 text-xs font-semibold"
          style={{
            backgroundColor: "var(--status-ready-bg)",
            borderColor: "var(--status-ready-border)",
            color: "var(--status-ready-text)",
          }}
        >
          {notice}
        </div>
      )}
      {error && (
        <div
          role="alert"
          className="animate-enter mb-4 rounded-[12px] border px-4 py-3 text-xs font-semibold"
          style={{
            backgroundColor: "var(--status-error-bg)",
            borderColor: "var(--status-error-border)",
            color: "var(--status-error-text)",
          }}
        >
          {error}
        </div>
      )}

      {/* Balanced 40/60 Two-Column FigCraft Layout (PC-ADM-02 Frame 167 & MOB-ADM-02) */}
      <div className="grid gap-5 lg:min-h-0 lg:flex-1 lg:grid-cols-12">
        {/* Left Card (520px ~5 cols): Live Per-Page Pricing & Printer Capability */}
        <form
          onSubmit={handleSaveSettings}
          className="animate-enter flex flex-col justify-between rounded-[20px] border p-5 lg:col-span-5 lg:h-full lg:overflow-y-auto"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div className="space-y-4">
            <div>
              <h1
                className="heading-balance text-lg font-bold tracking-tight sm:text-[20px]"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="sm:hidden">Live Per-Page Rates &amp; Color Flag</span>
                <span className="hidden sm:inline">
                  Live Per-Page Pricing &amp; Printer Capability
                </span>
              </h1>
              <p
                className="body-pretty mt-1 hidden text-xs leading-relaxed sm:block"
                style={{ color: "var(--text-secondary)" }}
              >
                Changes broadcast instantly (&lt;2s via WebSocket) to both Customer Web Studio and
                Kiosk POS banner.
              </p>
            </div>

            {/* Inline B&W Rate Row (PC-ADM-02 Frame 169) */}
            <div
              className="flex h-[56px] items-center justify-between gap-3 rounded-[14px] border px-4"
              style={{
                backgroundColor: "var(--palette-slate-50)",
                borderColor: "var(--border-strong)",
              }}
            >
              <label
                htmlFor="op-bw-price"
                className="text-[13px] font-semibold sm:text-sm"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="sm:hidden">B&amp;W Rate</span>
                <span className="hidden sm:inline">A4 Black &amp; White Rate (PHP)</span>
              </label>
              <div className="flex items-center gap-1.5">
                <span
                  className="font-mono-tabular text-base font-bold"
                  style={{ color: "var(--text-primary)" }}
                >
                  ₱
                </span>
                <input
                  id="op-bw-price"
                  type="number"
                  step="0.50"
                  min="0.50"
                  max="500"
                  value={bwPrice}
                  onChange={(e) => setBwPrice(e.target.value)}
                  className="font-mono-tabular focus-ring h-9 w-20 rounded-[8px] border px-2 text-right text-base font-bold"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                />
              </div>
            </div>

            {/* Inline Color Rate Row (PC-ADM-02 Frame 170) */}
            <div
              className="flex h-[56px] items-center justify-between gap-3 rounded-[14px] border px-4"
              style={{
                backgroundColor: "var(--palette-slate-50)",
                borderColor: "var(--border-strong)",
              }}
            >
              <label
                htmlFor="op-color-price"
                className="text-[13px] font-semibold sm:text-sm"
                style={{ color: "var(--text-primary)" }}
              >
                <span className="sm:hidden">Color Rate</span>
                <span className="hidden sm:inline">A4 Full Color Rate (PHP)</span>
              </label>
              <div className="flex items-center gap-1.5">
                <span
                  className="font-mono-tabular text-base font-bold"
                  style={{ color: "var(--action-primary)" }}
                >
                  ₱
                </span>
                <input
                  id="op-color-price"
                  type="number"
                  step="0.50"
                  min="0.50"
                  max="500"
                  value={colorPrice}
                  onChange={(e) => setColorPrice(e.target.value)}
                  className="font-mono-tabular focus-ring h-9 w-20 rounded-[8px] border px-2 text-right text-base font-bold"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--action-primary)",
                  }}
                />
              </div>
            </div>

            {/* Emerald Supports Color Toggle Row (PC-ADM-02 Frame 171 / MOB-ADM-02 Frame 581) */}
            <button
              type="button"
              role="switch"
              aria-checked={supportsColor}
              onClick={() => setSupportsColor((v) => !v)}
              className="tactile-press focus-ring flex min-h-[52px] w-full items-center justify-between gap-3 rounded-[14px] border px-4 py-3 text-left"
              style={{
                backgroundColor: supportsColor ? "var(--status-ready-bg)" : "var(--bg-elevated)",
                borderColor: supportsColor ? "var(--status-ready-border)" : "var(--border-strong)",
                color: supportsColor ? "var(--status-ready-text)" : "var(--text-secondary)",
              }}
            >
              <span className="text-[13px] font-bold sm:text-sm">
                <span className="sm:hidden">Supports Color</span>
                <span className="hidden sm:inline">Supports Color Printing (supports_color)</span>
              </span>
              <span
                className="font-mono-tabular inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-bold"
                style={{
                  backgroundColor: "var(--bg-surface)",
                  borderColor: supportsColor
                    ? "var(--status-ready-border)"
                    : "var(--border-subtle)",
                  color: supportsColor ? "var(--status-ready-text)" : "var(--text-secondary)",
                }}
              >
                <span>{supportsColor ? "ENABLED" : "DISABLED"}</span>
                <span
                  aria-hidden="true"
                  className="h-2 w-2 rounded-full"
                  style={{
                    backgroundColor: supportsColor
                      ? "var(--status-ready-dot)"
                      : "var(--text-secondary)",
                  }}
                />
              </span>
            </button>

            {/* Compact Additional Kiosk Parameters */}
            <div
              className="space-y-3 rounded-[14px] border p-4"
              style={{
                backgroundColor: "var(--bg-well)",
                borderColor: "var(--border-subtle)",
              }}
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="op-max-mb"
                    className="mb-1 block text-[11px] font-semibold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Max Upload (MB)
                  </label>
                  <input
                    id="op-max-mb"
                    type="number"
                    min="1"
                    max="100"
                    value={maxUploadMb}
                    onChange={(e) => setMaxUploadMb(e.target.value)}
                    className="input-sky font-mono-tabular h-10 w-full rounded-[8px] px-3 text-xs font-bold"
                  />
                </div>
                <div>
                  <label
                    htmlFor="op-timeout"
                    className="mb-1 block text-[11px] font-semibold"
                    style={{ color: "var(--text-secondary)" }}
                  >
                    Pick-Up Timeout (min)
                  </label>
                  <input
                    id="op-timeout"
                    type="number"
                    min="5"
                    max="240"
                    value={pickupTimeout}
                    onChange={(e) => setPickupTimeout(e.target.value)}
                    className="input-sky font-mono-tabular h-10 w-full rounded-[8px] px-3 text-xs font-bold"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="op-ssid"
                  className="mb-1 block text-[11px] font-semibold"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Local Pi Wi-Fi SSID (Kiosk QR Modal)
                </label>
                <input
                  id="op-ssid"
                  type="text"
                  value={wifiSsid}
                  onChange={(e) => setWifiSsid(e.target.value)}
                  className="input-sky font-mono-tabular h-10 w-full rounded-[8px] px-3 text-xs font-semibold"
                />
              </div>
            </div>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="tactile-press focus-ring mt-5 flex h-12 w-full items-center justify-center gap-2 rounded-[10px] px-5 text-sm font-bold text-white disabled:opacity-50"
            style={{
              backgroundColor: "var(--action-primary)",
              boxShadow: "var(--shadow-soft-button)",
            }}
          >
            <FloppyDisk size={17} weight="bold" aria-hidden="true" />
            <span>{saving ? "Saving & Syncing..." : "Save & Broadcast Shop Settings"}</span>
          </button>
        </form>

        {/* Right Card (796px ~7 cols): Hardware Health & Excess-Coin Refund Verification Desk (PC-ADM-02 Frame 173) */}
        <section
          className="animate-enter space-y-4 rounded-[20px] border p-5 lg:col-span-7 lg:h-full lg:overflow-y-auto"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            boxShadow: "var(--shadow-card)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2
              className="heading-balance text-lg font-bold tracking-tight sm:text-[20px]"
              style={{ color: "var(--text-primary)" }}
            >
              Hardware Health &amp; Excess-Coin Refund Verification Desk
            </h2>

            {/* Compact Live Revenue & Queue Summary */}
            <div className="font-mono-tabular flex items-center gap-2 text-xs font-bold">
              <span
                className="rounded-full border px-3 py-1"
                style={{
                  backgroundColor: "var(--bg-highlight)",
                  borderColor: "var(--palette-blue-100)",
                  color: "var(--text-brand)",
                }}
              >
                Revenue: {formatPhp(overview?.stats.paid_revenue_php ?? 0)}
              </span>
              <span
                className="rounded-full border px-3 py-1"
                style={{
                  backgroundColor: "var(--bg-elevated)",
                  borderColor: "var(--border-subtle)",
                  color: "var(--text-primary)",
                }}
              >
                Queue: {overview?.stats.active_queue_count ?? 0}
              </span>
            </div>
          </div>

          {/* 3 Structured Hardware Health Pills inside #EEF7FD Tray (PC-ADM-02 Frame 174) */}
          <div
            className="grid gap-2.5 rounded-[14px] border p-3.5 sm:grid-cols-3"
            style={{
              backgroundColor: "var(--palette-slate-50)",
              borderColor: "var(--border-subtle)",
            }}
          >
            <div
              className="flex h-[38px] items-center justify-center gap-2 rounded-[10px] border px-3 text-xs font-bold whitespace-nowrap"
              style={{
                backgroundColor: cupsReady ? "var(--status-ready-bg)" : "var(--status-error-bg)",
                borderColor: cupsReady
                  ? "var(--status-ready-border)"
                  : "var(--status-error-border)",
                color: cupsReady ? "var(--status-ready-text)" : "var(--status-error-text)",
              }}
            >
              <span
                aria-hidden="true"
                className="live-dot h-2 w-2 rounded-full"
                style={{
                  backgroundColor: cupsReady
                    ? "var(--status-ready-dot)"
                    : "var(--status-error-dot)",
                }}
              />
              <span>CUPS Printer: {cupsReady ? "A4 Ready" : "Paused"}</span>
            </div>

            <div
              className="flex h-[38px] items-center justify-center gap-2 rounded-[10px] border px-3 text-xs font-bold whitespace-nowrap"
              style={{
                backgroundColor: "var(--status-ready-bg)",
                borderColor: "var(--status-ready-border)",
                color: "var(--status-ready-text)",
              }}
            >
              <span
                aria-hidden="true"
                className="live-dot h-2 w-2 rounded-full"
                style={{ backgroundColor: "var(--status-ready-dot)" }}
              />
              <span>ESP32 Coin Sensor: Online</span>
            </div>

            <div
              className="flex h-[38px] items-center justify-center gap-2 rounded-[10px] border px-3 text-xs font-bold whitespace-nowrap"
              style={{
                backgroundColor: "var(--status-ready-bg)",
                borderColor: "var(--status-ready-border)",
                color: "var(--status-ready-text)",
              }}
            >
              <span
                aria-hidden="true"
                className="live-dot h-2 w-2 rounded-full"
                style={{ backgroundColor: "var(--status-ready-dot)" }}
              />
              <span>SQLite WAL: Healthy</span>
            </div>
          </div>

          {/* Machine Mode Override Strip */}
          <div>
            <div
              className="mb-2 text-xs font-bold tracking-wider uppercase"
              style={{ color: "var(--text-secondary)" }}
            >
              Kiosk Status Override
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  {
                    status: "online_ready" as const,
                    msg: null,
                    label: "Online & Ready",
                    tone: "ready",
                  },
                  {
                    status: "offline_coin_only" as const,
                    msg: "No internet — Local Wi-Fi Coin-Only Mode",
                    label: "Offline Coin-Only",
                    tone: "warn",
                  },
                  {
                    status: "paused_out_of_paper" as const,
                    msg: "A4 tray empty — Refill paper",
                    label: "Out of Paper",
                    tone: "error",
                  },
                  {
                    status: "paused_paper_jam" as const,
                    msg: "Clear paper jam in roller assembly",
                    label: "Paper Jam",
                    tone: "error",
                  },
                ] as const
              ).map((item) => {
                const active = currentStatus === item.status;
                const bg =
                  item.tone === "ready"
                    ? "var(--status-ready-bg)"
                    : item.tone === "warn"
                      ? "var(--status-warn-bg)"
                      : "var(--status-error-bg)";
                const bdr =
                  item.tone === "ready"
                    ? "var(--status-ready-border)"
                    : item.tone === "warn"
                      ? "var(--status-warn-border)"
                      : "var(--status-error-border)";
                const txt =
                  item.tone === "ready"
                    ? "var(--status-ready-text)"
                    : item.tone === "warn"
                      ? "var(--status-warn-text)"
                      : "var(--status-error-text)";
                return (
                  <button
                    key={item.status}
                    type="button"
                    onClick={() => handleStatusChange(item.status, item.msg)}
                    className="tactile-press focus-ring flex h-10 items-center justify-center gap-1.5 rounded-[10px] border px-2.5 text-xs font-bold"
                    style={{
                      backgroundColor: bg,
                      borderColor: active ? txt : bdr,
                      color: txt,
                      boxShadow: active ? "var(--shadow-pill)" : "none",
                    }}
                  >
                    {active && <Check size={13} weight="bold" aria-hidden="true" />}
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Excess Credit & Defect Refund Claims (PC-ADM-02 Frame 175 & MOB-ADM-02 Frame 583) */}
          <div className="space-y-3 pt-1">
            <h3 className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
              Logged Excess Credit &amp; Defect Refund Claims (Verify via Customer Job PIN)
            </h3>

            {/* Manual PIN Lookup Form */}
            <div className="flex gap-2">
              <label htmlFor="refund-pin-input" className="sr-only">
                Customer Job PIN for refund settlement
              </label>
              <input
                id="refund-pin-input"
                type="text"
                value={refundPin}
                onChange={(e) => setRefundPin(e.target.value.toUpperCase())}
                placeholder="Enter Customer 6-Char Job PIN (e.g. N8C4F2)"
                className="input-sky font-mono-tabular h-11 flex-1 rounded-[10px] px-3.5 text-xs font-bold tracking-widest uppercase"
              />
              <button
                type="button"
                onClick={() => refundPin.trim() && handleResolveRefund(refundPin)}
                className="tactile-press focus-ring h-11 shrink-0 rounded-[10px] px-4 text-xs font-bold text-white"
                style={{ backgroundColor: "var(--action-primary)" }}
              >
                Verify &amp; Mark Paid
              </button>
            </div>

            {/* Amber Logged Claim Rows */}
            <div className="space-y-2.5">
              {overview && overview.pending_refunds.length > 0 ? (
                overview.pending_refunds.map((item) => (
                  <div
                    key={item.job_id}
                    className="flex flex-col justify-between gap-2.5 rounded-[12px] border px-4 py-3 sm:flex-row sm:items-center"
                    style={{
                      backgroundColor: "var(--status-warn-bg)",
                      borderColor: "var(--status-warn-border)",
                    }}
                  >
                    <div
                      className="text-xs font-bold sm:text-[13px]"
                      style={{ color: "var(--status-warn-text)" }}
                    >
                      <span className="font-mono-tabular">{item.queue_id}</span> • Excess Coin
                      Credit Logged:{" "}
                      <span className="font-mono-tabular">{formatPhp(item.excess_credit)}</span>{" "}
                      <span className="font-mono-tabular font-semibold opacity-80">
                        (PIN: {item.job_pin})
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResolveRefund(item.job_pin)}
                      className="tactile-press focus-ring inline-flex h-9 shrink-0 items-center justify-center gap-1 rounded-[8px] px-3 text-xs font-bold hover:underline"
                      style={{
                        backgroundColor: "var(--bg-surface)",
                        border: "1px solid var(--status-warn-border)",
                        color: "var(--status-warn-text)",
                      }}
                    >
                      <span>Verify PIN &amp; Mark Paid</span>
                      <ArrowRight size={13} weight="bold" aria-hidden="true" />
                    </button>
                  </div>
                ))
              ) : (
                <div
                  className="rounded-[12px] border px-4 py-5 text-center text-xs"
                  style={{
                    backgroundColor: "var(--palette-slate-50)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  No unsettled excess-coin credits or defect claims.
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
