import React, { useCallback, useEffect, useState } from "react";
import {
  CheckCircle,
  Coins,
  CurrencyDollar,
  FloppyDisk,
  Printer,
  ShieldWarning,
  WifiHigh,
} from "@phosphor-icons/react";
import type { MachineStatus, OperatorOverview } from "@shared/contracts/types";
import { useAuth } from "../context/AuthContext";
import { apiClient } from "../lib/apiClient";
import { formatPhp } from "../lib/pageRange";
import { StatusPill } from "../components/StatusPill";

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
        <div className="surface-card p-8">
          <ShieldWarning size={36} weight="duotone" className="mx-auto" style={{ color: "var(--status-error-dot)" }} />
          <h1 className="mt-3 text-lg font-bold">Operator Access Required</h1>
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
    try {
      await apiClient.setOperatorMachineStatus(status, msg);
      await refreshAll();
      await loadOverview();
      setNotice(`Machine status updated to ${status}.`);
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

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 pb-28 sm:px-6 lg:pb-10">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
            Operator Console
          </h1>
          <p className="text-xs" style={{ color: "var(--text-secondary)" }}>
            Live pricing configuration, kiosk health diagnostics, and excess-credit refund desk.
          </p>
        </div>
        {overview && <StatusPill status={overview.machine_status} />}
      </div>

      {notice && (
        <div
          className="mb-4 rounded-[12px] border px-4 py-3 text-xs font-semibold"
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
          className="mb-4 rounded-[12px] border px-4 py-3 text-xs font-semibold"
          style={{
            backgroundColor: "var(--status-error-bg)",
            borderColor: "var(--status-error-border)",
            color: "var(--status-error-text)",
          }}
        >
          {error}
        </div>
      )}

      {/* Hardware Health & KPI Strip */}
      <div className="mb-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="surface-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            <span>Paid Revenue</span>
            <CurrencyDollar size={17} style={{ color: "var(--action-primary)" }} />
          </div>
          <div className="font-mono-tabular mt-1.5 text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
            {formatPhp(overview?.stats.paid_revenue_php ?? 0)}
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            <span>Active Queue</span>
            <Printer size={17} style={{ color: "var(--action-primary)" }} />
          </div>
          <div className="font-mono-tabular mt-1.5 text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
            {overview?.stats.active_queue_count ?? 0} jobs
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            <span>Pending Coin Refunds</span>
            <Coins size={17} style={{ color: "var(--status-warn-dot)" }} />
          </div>
          <div className="font-mono-tabular mt-1.5 text-2xl font-bold" style={{ color: "var(--text-primary)" }}>
            {overview?.stats.pending_refunds_count ?? 0}
          </div>
        </div>

        <div className="surface-card p-4">
          <div className="flex items-center justify-between text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
            <span>Local Wi-Fi Hotspot</span>
            <WifiHigh size={17} style={{ color: "var(--status-ready-dot)" }} />
          </div>
          <div className="font-mono-tabular mt-1.5 truncate text-base font-bold" style={{ color: "var(--text-brand)" }}>
            {config.local_wifi_ssid}
          </div>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Live Pricing & Capability Editor */}
        <form onSubmit={handleSaveSettings} className="surface-card space-y-4 p-5 lg:col-span-7">
          <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
            Shop Pricing &amp; Printer Settings
          </h2>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                A4 B&amp;W Price (₱ / page)
              </label>
              <input
                type="number"
                step="0.50"
                min="0.50"
                max="500"
                value={bwPrice}
                onChange={(e) => setBwPrice(e.target.value)}
                className="font-mono-tabular w-full rounded-[10px] border bg-white px-3 py-2.5 text-sm font-bold"
                style={{ borderColor: "var(--border-strong)" }}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                A4 Color Price (₱ / page)
              </label>
              <input
                type="number"
                step="0.50"
                min="0.50"
                max="500"
                value={colorPrice}
                onChange={(e) => setColorPrice(e.target.value)}
                className="font-mono-tabular w-full rounded-[10px] border bg-white px-3 py-2.5 text-sm font-bold"
                style={{ borderColor: "var(--border-strong)" }}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Max Upload Limit (MB)
              </label>
              <input
                type="number"
                min="1"
                max="100"
                value={maxUploadMb}
                onChange={(e) => setMaxUploadMb(e.target.value)}
                className="font-mono-tabular w-full rounded-[10px] border bg-white px-3 py-2.5 text-sm font-bold"
                style={{ borderColor: "var(--border-strong)" }}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                Pick-Up Timeout (Minutes)
              </label>
              <input
                type="number"
                min="5"
                max="240"
                value={pickupTimeout}
                onChange={(e) => setPickupTimeout(e.target.value)}
                className="font-mono-tabular w-full rounded-[10px] border bg-white px-3 py-2.5 text-sm font-bold"
                style={{ borderColor: "var(--border-strong)" }}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
              Local Pi Wi-Fi SSID (shown on Kiosk QR modal)
            </label>
            <input
              type="text"
              value={wifiSsid}
              onChange={(e) => setWifiSsid(e.target.value)}
              className="font-mono-tabular w-full rounded-[10px] border bg-white px-3 py-2.5 text-sm font-semibold"
              style={{ borderColor: "var(--border-strong)" }}
            />
          </div>

          <label className="surface-well flex cursor-pointer items-center justify-between px-4 py-3">
            <div>
              <div className="text-sm font-bold" style={{ color: "var(--text-primary)" }}>
                Printer Supports Color Mode
              </div>
              <div className="text-xs" style={{ color: "var(--text-secondary)" }}>
                Disable to lock all customer uploads strictly to Black &amp; White.
              </div>
            </div>
            <input
              type="checkbox"
              checked={supportsColor}
              onChange={(e) => setSupportsColor(e.target.checked)}
              className="h-5 w-5 accent-[#0270b2]"
            />
          </label>

          <button
            type="submit"
            disabled={saving}
            className="tactile-press inline-flex min-h-[46px] items-center gap-2 rounded-[10px] px-5 text-sm font-bold text-white"
            style={{
              backgroundColor: "var(--action-primary)",
              boxShadow: "var(--shadow-soft-button)",
            }}
          >
            <FloppyDisk size={17} weight="bold" />
            {saving ? "Saving & Syncing..." : "Save & Broadcast Live"}
          </button>
        </form>

        {/* Machine State Controls & Refund Desk */}
        <div className="space-y-5 lg:col-span-5">
          <div className="surface-card p-5">
            <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
              Kiosk Health &amp; Mode Override
            </h2>
            <div className="mt-3 grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => handleStatusChange("online_ready", null)}
                className="tactile-press min-h-[42px] rounded-[10px] border px-3 text-xs font-bold"
                style={{
                  backgroundColor: "var(--status-ready-bg)",
                  borderColor: "var(--status-ready-border)",
                  color: "var(--status-ready-text)",
                }}
              >
                Online &amp; Ready
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange("offline_coin_only", "No internet — Local Wi-Fi Coin-Only Mode")}
                className="tactile-press min-h-[42px] rounded-[10px] border px-3 text-xs font-bold"
                style={{
                  backgroundColor: "var(--status-warn-bg)",
                  borderColor: "var(--status-warn-border)",
                  color: "var(--status-warn-text)",
                }}
              >
                Offline Coin-Only
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange("paused_out_of_paper", "A4 tray empty — Refill paper")}
                className="tactile-press min-h-[42px] rounded-[10px] border px-3 text-xs font-bold"
                style={{
                  backgroundColor: "var(--status-error-bg)",
                  borderColor: "var(--status-error-border)",
                  color: "var(--status-error-text)",
                }}
              >
                Pause: Out of Paper
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange("paused_paper_jam", "Clear paper jam in roller assembly")}
                className="tactile-press min-h-[42px] rounded-[10px] border px-3 text-xs font-bold"
                style={{
                  backgroundColor: "var(--status-error-bg)",
                  borderColor: "var(--status-error-border)",
                  color: "var(--status-error-text)",
                }}
              >
                Pause: Paper Jam
              </button>
            </div>
          </div>

          <div className="surface-card p-5">
            <h2 className="text-base font-bold" style={{ color: "var(--text-primary)" }}>
              Excess-Credit Refund Desk
            </h2>
            <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
              Verify a customer&apos;s 6-char Job PIN or settle logged excess coin credits below.
            </p>

            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={refundPin}
                onChange={(e) => setRefundPin(e.target.value.toUpperCase())}
                placeholder="Job PIN (e.g. N8C4F2)"
                className="font-mono-tabular flex-1 rounded-[10px] border bg-white px-3 py-2 text-xs font-bold tracking-widest uppercase"
                style={{ borderColor: "var(--border-strong)" }}
              />
              <button
                type="button"
                onClick={() => refundPin.trim() && handleResolveRefund(refundPin)}
                className="tactile-press rounded-[10px] px-3.5 text-xs font-bold text-white"
                style={{ backgroundColor: "var(--action-primary)" }}
              >
                Mark Paid
              </button>
            </div>

            <div className="mt-4 space-y-2">
              {overview && overview.pending_refunds.length > 0 ? (
                overview.pending_refunds.map((item) => (
                  <div
                    key={item.job_id}
                    className="surface-well flex items-center justify-between px-3 py-2.5 text-xs"
                  >
                    <div>
                      <span className="font-mono-tabular font-bold" style={{ color: "var(--text-brand)" }}>
                        {item.queue_id}
                      </span>{" "}
                      <span className="font-mono-tabular" style={{ color: "var(--text-secondary)" }}>
                        ({item.job_pin})
                      </span>
                      <div className="font-mono-tabular font-bold" style={{ color: "var(--status-warn-text)" }}>
                        {formatPhp(item.excess_credit)} excess
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleResolveRefund(item.job_pin)}
                      className="tactile-press inline-flex items-center gap-1 rounded-[8px] px-2.5 py-1.5 text-xs font-bold text-white"
                      style={{ backgroundColor: "var(--palette-emerald-600)" }}
                    >
                      <CheckCircle size={13} weight="bold" />
                      Settle
                    </button>
                  </div>
                ))
              ) : (
                <div className="surface-well px-3 py-4 text-center text-xs" style={{ color: "var(--text-secondary)" }}>
                  No unsettled excess-coin credits.
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
