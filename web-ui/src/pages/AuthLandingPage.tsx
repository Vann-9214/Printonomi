import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowRight,
  Clock,
  Printer,
  ShieldCheck,
  SignIn,
  UserPlus,
  Lightning,
  WifiHigh,
} from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { StatusPill } from "../components/StatusPill";
import { PrivacyNoticeCard } from "../components/PrivacyNoticeCard";
import { formatPhp } from "../lib/pageRange";
import { IS_CLOUD_DEMO } from "../lib/apiClient";

export function AuthLandingPage() {
  const { config, publicQueue, login, register, continueAsGuest } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<"signin" | "register">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user =
        tab === "signin"
          ? await login(email, password)
          : await register(displayName, email, password);
      navigate(user.role === "operator" ? "/operator" : "/studio");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Authentication failed.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleGuest = () => {
    continueAsGuest();
    navigate("/studio");
  };

  return (
    <div className="mx-auto flex min-h-[calc(100vh-44px)] max-w-6xl items-center px-4 py-8 sm:px-6 lg:px-8">
      <div className="grid w-full gap-6 lg:grid-cols-12">
        {/* Left Brand Showcase (PC-00) */}
        <div className="surface-card animate-enter flex flex-col justify-between p-6 sm:p-8 lg:col-span-6">
          <div>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5">
                <div
                  className="flex h-11 w-11 items-center justify-center rounded-[12px] text-white"
                  style={{
                    backgroundColor: "var(--action-primary)",
                    boxShadow: "var(--shadow-soft-button)",
                  }}
                >
                  <Printer size={24} weight="bold" />
                </div>
                <div>
                  <span className="text-xl font-bold tracking-tight" style={{ color: "var(--text-primary)" }}>
                    Printonomi
                  </span>
                  <div className="text-[11px] font-semibold" style={{ color: "var(--text-brand)" }}>
                    Self-Service Campus Printing Kiosk
                  </div>
                </div>
              </div>
              <StatusPill status={publicQueue.machine_status} />
            </div>

            <h1
              className="mt-7 text-3xl font-bold tracking-tight sm:text-4xl"
              style={{ color: "var(--text-primary)", lineHeight: 1.15 }}
            >
              Upload, customize &amp; print directly on the kiosk Wi-Fi.
            </h1>
            <p className="mt-3 text-sm leading-relaxed" style={{ color: "var(--text-secondary)" }}>
              Works 100% locally on{" "}
              <span className="font-mono-tabular font-semibold" style={{ color: "var(--text-primary)" }}>
                {config.local_wifi_ssid}
              </span>{" "}
              with zero Google login or cloud dependency. Preview every A4 page, pick B&amp;W or Color per page, and pay with coins or e-wallet.
            </p>

            {/* Live Shop Rate & Policy Pills */}
            <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="surface-well p-3">
                <div className="text-[11px] font-semibold" style={{ color: "var(--text-secondary)" }}>
                  A4 B&amp;W Rate
                </div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                  {formatPhp(config.bw_price_per_page)}
                  <span className="text-xs font-normal">/pg</span>
                </div>
              </div>
              <div className="surface-well p-3">
                <div className="text-[11px] font-semibold" style={{ color: "var(--text-secondary)" }}>
                  A4 Color Rate
                </div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold" style={{ color: "var(--text-brand)" }}>
                  {config.supports_color ? formatPhp(config.color_price_per_page) : "B&W Only"}
                  {config.supports_color && <span className="text-xs font-normal">/pg</span>}
                </div>
              </div>
              <div className="surface-well col-span-2 p-3 sm:col-span-1">
                <div className="flex items-center gap-1 text-[11px] font-semibold" style={{ color: "var(--text-secondary)" }}>
                  <Clock size={12} /> Walk-In Timer
                </div>
                <div className="font-mono-tabular mt-0.5 text-lg font-bold" style={{ color: "var(--text-primary)" }}>
                  02:00
                  <span className="text-xs font-normal"> min</span>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-6 space-y-3">
            <PrivacyNoticeCard compact />
            <div className="flex flex-wrap items-center gap-4 text-xs" style={{ color: "var(--text-secondary)" }}>
              <span className="inline-flex items-center gap-1.5">
                <WifiHigh size={15} weight="bold" style={{ color: "var(--action-primary)" }} />
                100% Offline Local Accounts
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={15} weight="bold" style={{ color: "var(--status-ready-dot)" }} />
                Two-Code Queue ID + Secret PIN
              </span>
            </div>
          </div>
        </div>

        {/* Right Auth Form + Walk-In Guest Choice */}
        <div className="space-y-4 lg:col-span-6">
          <div className="surface-card animate-enter p-6 sm:p-7">
            {/* Segmented Tab Switch */}
            <div
              className="grid grid-cols-2 gap-1 rounded-[12px] p-1"
              style={{ backgroundColor: "var(--bg-elevated)" }}
            >
              <button
                type="button"
                onClick={() => {
                  setTab("signin");
                  setError(null);
                }}
                className="tactile-press flex min-h-[42px] items-center justify-center gap-1.5 rounded-[9px] text-sm font-semibold"
                style={{
                  backgroundColor: tab === "signin" ? "var(--bg-surface)" : "transparent",
                  color: tab === "signin" ? "var(--text-primary)" : "var(--text-secondary)",
                  boxShadow: tab === "signin" ? "var(--shadow-card)" : "none",
                }}
              >
                <SignIn size={16} weight="bold" />
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("register");
                  setError(null);
                }}
                className="tactile-press flex min-h-[42px] items-center justify-center gap-1.5 rounded-[9px] text-sm font-semibold"
                style={{
                  backgroundColor: tab === "register" ? "var(--bg-surface)" : "transparent",
                  color: tab === "register" ? "var(--text-primary)" : "var(--text-secondary)",
                  boxShadow: tab === "register" ? "var(--shadow-card)" : "none",
                }}
              >
                <UserPlus size={16} weight="bold" />
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 space-y-3.5">
              {tab === "register" && (
                <div>
                  <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                    Display Name
                  </label>
                  <input
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Juan Dela Cruz"
                    className="w-full rounded-[10px] border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-2"
                    style={{ borderColor: "var(--border-strong)", color: "var(--text-primary)" }}
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="juan@student.edu.ph"
                  className="w-full rounded-[10px] border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-2"
                  style={{ borderColor: "var(--border-strong)", color: "var(--text-primary)" }}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold" style={{ color: "var(--text-secondary)" }}>
                  Password {tab === "register" && <span className="font-normal">(min. 8 characters)</span>}
                </label>
                <input
                  type="password"
                  required
                  minLength={tab === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-[10px] border bg-white px-3.5 py-2.5 text-sm outline-none focus:ring-2"
                  style={{ borderColor: "var(--border-strong)", color: "var(--text-primary)" }}
                />
              </div>

              {error && (
                <div
                  className="rounded-[10px] border px-3.5 py-2.5 text-xs font-semibold"
                  style={{
                    backgroundColor: "var(--status-error-bg)",
                    borderColor: "var(--status-error-border)",
                    color: "var(--status-error-text)",
                  }}
                >
                  {error}
                </div>
              )}

              <button
                type="submit"
                disabled={submitting}
                className="tactile-press flex min-h-[48px] w-full items-center justify-center gap-2 rounded-[10px] px-4 py-3 text-sm font-bold text-white disabled:opacity-50"
                style={{
                  backgroundColor: "var(--action-primary)",
                  boxShadow: "var(--shadow-soft-button)",
                }}
              >
                <span>
                  {submitting
                    ? "Please wait..."
                    : tab === "signin"
                      ? "Sign In to Printonomi"
                      : "Create Local Account"}
                </span>
                <ArrowRight size={17} weight="bold" />
              </button>

              {IS_CLOUD_DEMO && (
                <div
                  className="rounded-[10px] border px-3 py-2 text-[11px]"
                  style={{
                    backgroundColor: "var(--bg-well)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <strong>Portfolio Demo Logins:</strong> Student{" "}
                  <code className="font-mono-tabular">juan@student.edu.ph</code> /{" "}
                  <code className="font-mono-tabular">printonomi123</code> • Operator{" "}
                  <code className="font-mono-tabular">admin@printonomi.local</code> /{" "}
                  <code className="font-mono-tabular">admin1234</code>
                </div>
              )}
            </form>
          </div>

          {/* Walk-In Guest Card */}
          <div
            className="animate-enter rounded-[20px] border p-5"
            style={{
              backgroundColor: "var(--bg-highlight)",
              borderColor: "var(--border-sky)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold" style={{ color: "var(--text-brand)" }}>
                  <Lightning size={15} weight="duotone" />
                  Quick On-Site Walk-In?
                </div>
                <p className="mt-1 text-xs" style={{ color: "var(--text-secondary)" }}>
                  Recommended for quick printing right at the kiosk — no account or saved print history.
                </p>
              </div>
              <button
                type="button"
                onClick={handleGuest}
                className="tactile-press inline-flex min-h-[46px] shrink-0 items-center justify-center gap-2 rounded-[10px] border bg-white px-4 py-2.5 text-sm font-bold"
                style={{
                  borderColor: "var(--action-primary)",
                  color: "var(--action-primary)",
                }}
              >
                Continue as Guest
                <ArrowRight size={16} weight="bold" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
