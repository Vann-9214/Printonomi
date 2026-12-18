import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowRight, Check, Eye, EyeSlash, Printer } from "@phosphor-icons/react";
import { useAuth } from "../context/AuthContext";
import { formatPhp } from "../lib/pageRange";
import { IS_CLOUD_DEMO } from "../lib/apiClient";

export function AuthLandingPage() {
  const { config, publicQueue, login, register, continueAsGuest } = useAuth();
  const navigate = useNavigate();

  const [tab, setTab] = useState<"signin" | "register">("signin");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const activeCount = publicQueue.summary.active_jobs_count;
  const isOnline = publicQueue.machine_status === "online_ready";
  const isOfflineCoin = publicQueue.machine_status === "offline_coin_only";

  const statusLabel = isOnline
    ? `Kiosk Online & Ready • ${activeCount} in Queue`
    : isOfflineCoin
      ? "Local Coin-Only Mode (Offline)"
      : "Kiosk Queue Paused";

  const statusBg = isOnline
    ? "var(--status-ready-bg)"
    : isOfflineCoin
      ? "var(--status-warn-bg)"
      : "var(--status-error-bg)";
  const statusBorder = isOnline
    ? "var(--status-ready-border)"
    : isOfflineCoin
      ? "var(--status-warn-border)"
      : "var(--status-error-border)";
  const statusText = isOnline
    ? "var(--status-ready-text)"
    : isOfflineCoin
      ? "var(--status-warn-text)"
      : "var(--status-error-text)";
  const statusDot = isOnline
    ? "var(--status-ready-dot)"
    : isOfflineCoin
      ? "var(--status-warn-dot)"
      : "var(--status-error-dot)";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);
    try {
      const user =
        tab === "signin"
          ? await login(email, password)
          : await register(displayName, email, password);
      // Matches FigCraft PC-ADM-01: Operators land on Live Queue
      navigate(user.role === "operator" ? "/live-queue" : "/studio");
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
    <div className="flex min-h-screen flex-col">
      {/* PC-00 Top Header Bar (68px — Desktop) */}
      <header
        className="hidden h-[68px] w-full border-b lg:block"
        style={{
          backgroundColor: "var(--bg-surface)",
          borderColor: "var(--border-subtle)",
        }}
      >
        <div className="mx-auto flex h-full max-w-[1440px] items-center justify-between px-8 xl:px-12">
          <div className="flex items-center gap-3">
            <span
              className="flex h-9 w-9 items-center justify-center rounded-[10px] text-white"
              style={{ backgroundColor: "var(--action-primary)" }}
            >
              <Printer size={19} weight="bold" aria-hidden="true" />
            </span>
            <span
              className="text-[19px] font-bold tracking-tight"
              style={{ color: "var(--text-primary)" }}
            >
              Printonomi
            </span>
            <span className="text-[13px] font-medium" style={{ color: "var(--text-secondary)" }}>
              Self-Service A4 Kiosk &amp; Web Studio
            </span>
          </div>

          <div className="flex items-center gap-3">
            <span
              className="font-mono-tabular inline-flex h-[30px] items-center rounded-full px-3.5 text-xs font-semibold"
              style={{
                backgroundColor: "var(--bg-elevated)",
                color: "var(--text-primary)",
              }}
            >
              A4 B&amp;W {formatPhp(config.bw_price_per_page)} • Color{" "}
              {config.supports_color ? formatPhp(config.color_price_per_page) : "Off"}
            </span>
            <span
              className="inline-flex h-[30px] items-center gap-2 rounded-full border px-3.5 text-xs font-semibold"
              style={{
                backgroundColor: statusBg,
                borderColor: statusBorder,
                color: statusText,
              }}
            >
              <span
                aria-hidden="true"
                className="live-dot h-2 w-2 rounded-full"
                style={{ backgroundColor: statusDot }}
              />
              {statusLabel}
            </span>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <div className="mx-auto flex w-full max-w-[1168px] flex-1 items-center justify-center px-4 py-5 sm:px-6 lg:py-8">
        {/* ================================================================
            MOBILE LAYOUT (MOB-00: 390×844) — Gradient Hero + Auth Card + Guest Card
           ================================================================ */}
        <div className="w-full max-w-[420px] space-y-4 lg:hidden">
          {/* MOB-00 Brand Blue Gradient Hero */}
          <section
            className="animate-enter rounded-[20px] p-5 text-white"
            style={{
              backgroundImage: "var(--brand-gradient)",
              boxShadow: "var(--shadow-elevated)",
            }}
          >
            <span
              className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold"
              style={{
                backgroundColor: statusBg,
                borderColor: statusBorder,
                color: statusText,
              }}
            >
              <span
                aria-hidden="true"
                className="live-dot h-1.5 w-1.5 rounded-full"
                style={{ backgroundColor: statusDot }}
              />
              <span className="font-mono-tabular">
                {isOnline ? "Kiosk Online" : isOfflineCoin ? "Coin-Only" : "Paused"} • B&amp;W{" "}
                {formatPhp(config.bw_price_per_page)} • Color{" "}
                {config.supports_color ? formatPhp(config.color_price_per_page) : "Off"}
              </span>
            </span>

            <h1 className="heading-balance mt-3.5 text-[22px] leading-tight font-bold tracking-tight text-white">
              Printonomi Self-Service A4 Studio
            </h1>
            <p className="body-pretty mt-2 text-xs leading-relaxed" style={{ color: "var(--palette-blue-50)" }}>
              100% offline-ready local account or walk-in Guest printing. PDFs auto-purge after print (RA 10173).
            </p>
          </section>

          {/* MOB-00 White Auth Card */}
          <section
            className="animate-enter rounded-[20px] border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-subtle)",
              boxShadow: "var(--shadow-card)",
            }}
          >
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
                className="tab-pill-transition focus-ring flex h-10 items-center justify-center rounded-[8px] text-[13px] font-semibold"
                style={{
                  backgroundColor: tab === "signin" ? "var(--bg-surface)" : "transparent",
                  color: tab === "signin" ? "var(--text-primary)" : "var(--text-secondary)",
                  boxShadow: tab === "signin" ? "var(--shadow-pill)" : "none",
                }}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setTab("register");
                  setError(null);
                }}
                className="tab-pill-transition focus-ring flex h-10 items-center justify-center rounded-[8px] text-[13px] font-semibold"
                style={{
                  backgroundColor: tab === "register" ? "var(--bg-surface)" : "transparent",
                  color: tab === "register" ? "var(--text-primary)" : "var(--text-secondary)",
                  boxShadow: tab === "register" ? "var(--shadow-pill)" : "none",
                }}
              >
                Create Account
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-4 space-y-3">
              {tab === "register" && (
                <div>
                  <label
                    htmlFor="mob-name"
                    className="mb-1 block text-xs font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Display Name
                  </label>
                  <input
                    id="mob-name"
                    type="text"
                    required
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Juan Dela Cruz"
                    className="input-sky h-12 w-full rounded-[10px] px-3.5 text-sm"
                  />
                </div>
              )}

              <div>
                <label
                  htmlFor="mob-email"
                  className="sr-only"
                >
                  Email Address
                </label>
                <input
                  id="mob-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="juan@student.edu.ph"
                  className="input-sky h-12 w-full rounded-[10px] px-3.5 text-sm"
                />
              </div>

              <div className="relative">
                <label htmlFor="mob-password" className="sr-only">
                  Password
                </label>
                <input
                  id="mob-password"
                  type={showPassword ? "text" : "password"}
                  required
                  minLength={tab === "register" ? 8 : 1}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={tab === "register" ? "Password (min. 8 chars)" : "••••••••••"}
                  className="input-sky h-12 w-full rounded-[10px] pr-16 pl-3.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((v) => !v)}
                  className="focus-ring absolute top-1/2 right-2.5 -translate-y-1/2 rounded-[6px] px-2 py-1 text-xs font-semibold"
                  style={{ color: "var(--action-primary)" }}
                >
                  {showPassword ? "Hide" : "Show"}
                </button>
              </div>

              {error && (
                <div
                  role="alert"
                  className="rounded-[10px] border px-3 py-2.5 text-xs font-semibold"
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
                className="tactile-press focus-ring flex h-[50px] w-full items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-bold text-white disabled:opacity-50"
                style={{
                  backgroundColor: "var(--action-primary)",
                  boxShadow: "var(--shadow-soft-button)",
                }}
              >
                <span>
                  {submitting
                    ? "Please wait..."
                    : tab === "signin"
                      ? "Sign In to My Account"
                      : "Create Local Account"}
                </span>
                <ArrowRight size={16} weight="bold" aria-hidden="true" />
              </button>

              {IS_CLOUD_DEMO && (
                <div
                  className="rounded-[10px] border px-3 py-2 text-[11px] leading-relaxed"
                  style={{
                    backgroundColor: "var(--bg-well)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-secondary)",
                  }}
                >
                  <strong>Demo Logins:</strong>{" "}
                  <code className="font-mono-tabular">juan@student.edu.ph</code> /{" "}
                  <code className="font-mono-tabular">printonomi123</code> • Admin:{" "}
                  <code className="font-mono-tabular">admin@printonomi.local</code> /{" "}
                  <code className="font-mono-tabular">admin1234</code>
                </div>
              )}
            </form>
          </section>

          {/* MOB-00 Guest Card */}
          <section
            className="animate-enter rounded-[20px] border p-5"
            style={{
              backgroundColor: "var(--bg-surface)",
              borderColor: "var(--border-strong)",
              boxShadow: "var(--shadow-card)",
            }}
          >
            <div
              className="text-center text-[11px] font-bold tracking-wider uppercase"
              style={{ color: "var(--text-secondary)" }}
            >
              Already standing at our kiosk?
            </div>
            <button
              type="button"
              onClick={handleGuest}
              className="tactile-press focus-ring mt-3 flex h-12 w-full items-center justify-center gap-2 rounded-[10px] border px-4 text-sm font-bold"
              style={{
                backgroundColor: "var(--palette-slate-50)",
                borderColor: "var(--border-strong)",
                color: "var(--text-primary)",
              }}
            >
              <span>Continue as Guest (Walk-In)</span>
              <ArrowRight size={16} weight="bold" aria-hidden="true" />
            </button>
            <p
              className="body-pretty mt-2.5 text-center text-xs leading-relaxed"
              style={{ color: "var(--text-secondary)" }}
            >
              Recommended for quick walk-in printing. Zero history saved — keep your 6-char Job PIN!
            </p>
          </section>
        </div>

        {/* ================================================================
            PC DESKTOP LAYOUT (PC-00: 1440×900) — Unified 1120px Split Card
           ================================================================ */}
        <div
          className="animate-enter hidden w-full max-w-[1120px] grid-cols-12 gap-3 rounded-[24px] border p-3 lg:grid"
          style={{
            backgroundColor: "var(--bg-surface)",
            borderColor: "var(--border-subtle)",
            boxShadow: "var(--shadow-hero-card)",
          }}
        >
          {/* Left Panel (480px ~5 cols): Brand Blue Gradient Showcase */}
          <section
            className="col-span-5 flex min-h-[680px] flex-col justify-between rounded-[16px] p-9 text-white"
            style={{ backgroundImage: "var(--brand-gradient)" }}
          >
            <div>
              <span
                className="inline-flex items-center rounded-full border px-3 py-1.5 text-[11px] font-bold tracking-wider uppercase"
                style={{
                  backgroundColor: "var(--palette-blue-950)",
                  borderColor: "var(--border-sky)",
                  color: "var(--palette-blue-50)",
                }}
              >
                100% Offline-Ready Raspberry Pi Kiosk
              </span>

              <h1 className="heading-balance mt-6 text-[32px] leading-[1.18] font-bold tracking-tight text-white">
                Fast, private A4 printing — from anywhere or right at the machine.
              </h1>

              <p
                className="body-pretty mt-4 text-sm leading-relaxed"
                style={{ color: "var(--palette-blue-50)" }}
              >
                Sign in with your local Printonomi account to keep active jobs, secret Job PINs,
                and print receipts synced — or jump straight into Guest Mode if you&apos;re already
                standing at the kiosk.
              </p>

              <ul className="mt-7 space-y-3.5 text-[13px] leading-snug" style={{ color: "var(--palette-blue-50)" }}>
                <li className="flex items-start gap-2.5">
                  <Check size={16} weight="bold" className="mt-0.5 shrink-0 text-white" aria-hidden="true" />
                  <span>
                    <strong className="text-white">My Jobs Inventory</strong> — Track owned jobs &amp;
                    past receipts privately
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} weight="bold" className="mt-0.5 shrink-0 text-white" aria-hidden="true" />
                  <span>
                    <strong className="text-white">Live Public Queue</strong> — Check kiosk wait time
                    with zero privacy leaks
                  </span>
                </li>
                <li className="flex items-start gap-2.5">
                  <Check size={16} weight="bold" className="mt-0.5 shrink-0 text-white" aria-hidden="true" />
                  <span>
                    <strong className="text-white">RA 10173 Protected</strong> — PDFs auto-purge
                    immediately after printing
                  </span>
                </li>
              </ul>
            </div>

            {/* Bottom White Live Shop Rates & Walk-In Policy Card */}
            <div
              className="mt-8 rounded-[14px] border p-4"
              style={{
                backgroundColor: "var(--bg-surface)",
                borderColor: "var(--palette-blue-100)",
              }}
            >
              <div
                className="text-[11px] font-bold tracking-wider uppercase"
                style={{ color: "var(--action-primary)" }}
              >
                Live Shop Rates &amp; Walk-In Policy
              </div>
              <div className="mt-2.5 grid grid-cols-3 gap-2">
                <div
                  className="font-mono-tabular flex h-[34px] items-center justify-center rounded-[8px] border text-xs font-bold"
                  style={{
                    backgroundColor: "var(--bg-elevated)",
                    borderColor: "var(--border-subtle)",
                    color: "var(--text-primary)",
                  }}
                >
                  B&amp;W {formatPhp(config.bw_price_per_page)}/pg
                </div>
                <div
                  className="font-mono-tabular flex h-[34px] items-center justify-center rounded-[8px] border text-xs font-bold"
                  style={{
                    backgroundColor: "var(--bg-highlight)",
                    borderColor: "var(--palette-blue-100)",
                    color: "var(--text-brand)",
                  }}
                >
                  {config.supports_color
                    ? `Color ${formatPhp(config.color_price_per_page)}/pg`
                    : "B&W Only"}
                </div>
                <div
                  className="flex h-[34px] items-center justify-center rounded-[8px] border text-xs font-bold"
                  style={{
                    backgroundColor: "var(--status-ready-bg)",
                    borderColor: "var(--status-ready-border)",
                    color: "var(--status-ready-text)",
                  }}
                >
                  2-Min Window
                </div>
              </div>
            </div>
          </section>

          {/* Right Panel (7 cols): Auth Form + Nested Guest Walk-In Box */}
          <section className="col-span-7 flex flex-col justify-center px-10 py-8">
            <div className="mx-auto w-full max-w-[514px]">
              <h2
                className="heading-balance text-[26px] font-bold tracking-tight"
                style={{ color: "var(--text-primary)" }}
              >
                Welcome to Printonomi
              </h2>
              <p className="body-pretty mt-1 text-sm" style={{ color: "var(--text-secondary)" }}>
                Local Email &amp; Password — works 100% offline on Kiosk Wi-Fi &amp; online.
              </p>

              {/* Segmented Tab Switch */}
              <div
                className="mt-6 grid h-11 grid-cols-2 gap-1 rounded-[12px] p-1"
                style={{ backgroundColor: "var(--bg-elevated)" }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setTab("signin");
                    setError(null);
                  }}
                  className="tab-pill-transition focus-ring flex items-center justify-center rounded-[8px] text-[13px] font-semibold"
                  style={{
                    backgroundColor: tab === "signin" ? "var(--bg-surface)" : "transparent",
                    color: tab === "signin" ? "var(--text-primary)" : "var(--text-secondary)",
                    boxShadow: tab === "signin" ? "var(--shadow-pill)" : "none",
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTab("register");
                    setError(null);
                  }}
                  className="tab-pill-transition focus-ring flex items-center justify-center rounded-[8px] text-[13px] font-semibold"
                  style={{
                    backgroundColor: tab === "register" ? "var(--bg-surface)" : "transparent",
                    color: tab === "register" ? "var(--text-primary)" : "var(--text-secondary)",
                    boxShadow: tab === "register" ? "var(--shadow-pill)" : "none",
                  }}
                >
                  Create Account
                </button>
              </div>

              <form onSubmit={handleSubmit} className="mt-5 space-y-4">
                {tab === "register" && (
                  <div>
                    <label
                      htmlFor="pc-name"
                      className="mb-1.5 block text-[13px] font-semibold"
                      style={{ color: "var(--text-primary)" }}
                    >
                      Display Name
                    </label>
                    <input
                      id="pc-name"
                      type="text"
                      required
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Juan Dela Cruz"
                      className="input-sky h-12 w-full rounded-[10px] px-4 text-sm"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="pc-email"
                    className="mb-1.5 block text-[13px] font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Email Address
                  </label>
                  <input
                    id="pc-email"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="juan.delacruz@student.edu.ph"
                    className="input-sky h-12 w-full rounded-[10px] px-4 text-sm"
                  />
                </div>

                <div>
                  <label
                    htmlFor="pc-password"
                    className="mb-1.5 block text-[13px] font-semibold"
                    style={{ color: "var(--text-primary)" }}
                  >
                    Password{" "}
                    {tab === "register" && (
                      <span className="font-normal" style={{ color: "var(--text-secondary)" }}>
                        (min. 8 characters)
                      </span>
                    )}
                  </label>
                  <div className="relative">
                    <input
                      id="pc-password"
                      type={showPassword ? "text" : "password"}
                      required
                      minLength={tab === "register" ? 8 : 1}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="input-sky h-12 w-full rounded-[10px] pr-20 pl-4 text-sm"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="focus-ring absolute top-1/2 right-3 inline-flex -translate-y-1/2 items-center gap-1 rounded-[6px] px-2 py-1 text-xs font-semibold"
                      style={{ color: "var(--action-primary)" }}
                    >
                      <span className="icon-swap h-3.5 w-3.5" aria-hidden="true">
                        <Eye
                          size={14}
                          className="icon-swap-layer absolute"
                          data-active={!showPassword}
                        />
                        <EyeSlash
                          size={14}
                          className="icon-swap-layer absolute"
                          data-active={showPassword}
                        />
                      </span>
                      <span>{showPassword ? "Hide" : "Show"}</span>
                    </button>
                  </div>
                </div>

                {error && (
                  <div
                    role="alert"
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
                  className="tactile-press focus-ring flex h-12 w-full items-center justify-center gap-2 rounded-[10px] px-4 text-sm font-bold text-white disabled:opacity-50"
                  style={{
                    backgroundColor: "var(--action-primary)",
                    boxShadow: "var(--shadow-soft-button)",
                  }}
                >
                  <span>
                    {submitting
                      ? "Please wait..."
                      : tab === "signin"
                        ? "Sign In to My Account"
                        : "Create Local Account"}
                  </span>
                  <ArrowRight size={17} weight="bold" aria-hidden="true" />
                </button>

                {IS_CLOUD_DEMO && (
                  <div
                    className="rounded-[10px] border px-3.5 py-2 text-[11px]"
                    style={{
                      backgroundColor: "var(--bg-well)",
                      borderColor: "var(--border-subtle)",
                      color: "var(--text-secondary)",
                    }}
                  >
                    <strong>Demo Accounts:</strong> Student{" "}
                    <code className="font-mono-tabular">juan@student.edu.ph</code> /{" "}
                    <code className="font-mono-tabular">printonomi123</code> • Operator{" "}
                    <code className="font-mono-tabular">admin@printonomi.local</code> /{" "}
                    <code className="font-mono-tabular">admin1234</code>
                  </div>
                )}
              </form>

              {/* Horizontal Divider (PC-00) */}
              <div className="my-6 flex items-center gap-3">
                <div className="h-px flex-1" style={{ backgroundColor: "var(--border-subtle)" }} />
                <span
                  className="text-[11px] font-bold tracking-wider uppercase"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Already in front of our kiosk?
                </span>
                <div className="h-px flex-1" style={{ backgroundColor: "var(--border-subtle)" }} />
              </div>

              {/* Nested Soft-Sky Guest Box (PC-00) */}
              <div
                className="rounded-[16px] border p-4"
                style={{
                  backgroundColor: "var(--palette-slate-50)",
                  borderColor: "var(--border-strong)",
                }}
              >
                <button
                  type="button"
                  onClick={handleGuest}
                  className="tactile-press focus-ring flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border px-4 text-sm font-bold"
                  style={{
                    backgroundColor: "var(--bg-surface)",
                    borderColor: "var(--border-strong)",
                    color: "var(--text-primary)",
                  }}
                >
                  <span>Continue as Guest (Quick Walk-In)</span>
                  <ArrowRight size={16} weight="bold" aria-hidden="true" />
                </button>
                <p
                  className="body-pretty mt-2.5 text-center text-xs leading-relaxed"
                  style={{ color: "var(--text-secondary)" }}
                >
                  Recommended only when already on-site. Prints immediately with zero saved account
                  history — save your 6-char Job PIN!
                </p>
              </div>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
